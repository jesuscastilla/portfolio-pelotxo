/**
 * ============================================================================
 * DIPLOTECH — BACKEND DE CITAS Y CONSULTAS EN GOOGLE WORKSPACE
 * Ejecutado desde: hola@diplotech.es (Google Workspace)
 * Unido a: jesuscastillalacal@gmail.com (bloqueo dual de calendarios + CRM compartido)
 *
 * Funcionalidades:
 *  1. inicializarTodo():
 *     Ejecútala una sola vez desde el editor de Apps Script en hola@diplotech.es
 *     para autorizar Calendar, Sheets y Gmail, crear la hoja CRM y compartirla
 *     con jesuscastillalacal@gmail.com.
 *  2. doGet(?action=slots&date=YYYY-MM-DD):
 *     Lee en tiempo real TANTO el calendario de hola@diplotech.es COMO el
 *     calendario personal jesuscastillalacal@gmail.com (L–S, 08:00–20:00, Europe/Madrid)
 *     y devuelve únicamente las franjas libres en ambos.
 *  3. doPost(JSON):
 *     - "presencial" (servicios básicos cerrados): bloquea cita en Calendar,
 *       registra orden en Google Sheets y envía email desde hola@diplotech.es
 *       CON la dirección exacta leída desde la pestaña "Configuración" (B2).
 *     - "llamada" (otras cosas / a medida): agenda llamada en Calendar,
 *       registra en Google Sheets y envía email SIN dirección física.
 *     - "correo" (otras cosas / email): registra consulta en Google Sheets
 *       y envía acuse + aviso interno SIN dirección física.
 * ============================================================================
 */

const CONFIG = {
  TIMEZONE: 'Europe/Madrid',
  CALENDAR_ID: 'primary', // Calendario principal de hola@diplotech.es (donde se crean las citas)
  // Calendarios que se consultan para bloquear huecos ocupados (empresa + personal):
  CONFLICT_CALENDAR_IDS: ['primary', 'jesuscastillalacal@gmail.com'],
  // Cuentas adicionales con acceso de editor a la hoja CRM de Google Sheets:
  SHARE_SHEET_WITH: ['jesuscastillalacal@gmail.com'],
  SPREADSHEET_ID: '',     // Si se deja vacío, se crea automáticamente en Google Drive
  SPREADSHEET_NAME: 'DiploTech — Gestión de Citas y Taller',
  CONFIG_SHEET_NAME: 'Configuración',
  REQUESTS_SHEET_NAME: 'Solicitudes',
  OWNER_EMAIL: 'hola@diplotech.es',
  SECONDARY_NOTIFY_EMAIL: 'jesuscastillalacal@gmail.com',
  OWNER_NAME: 'DiploTech · Jesús Castilla',
  BUSINESS_PHONE: '+34 687 407 347',
  SLOT_MINUTES: 30,
  MIN_NOTICE_HOURS: 2,
  MAX_DAYS_AHEAD: 28,

  // PRIVADO: Puedes dejar esto sin tocar y escribir tu dirección directamente
  // en la celda B2 de la pestaña "Configuración" de tu Google Sheet.
  EXACT_ADDRESS: 'Calle [ESCRIBE AQUÍ TU DIRECCIÓN EXACTA], 18680 Salobreña (Granada)',
  MAPS_URL: '',

  // Horario de atención: Lunes (1) a Sábado (6) de 08:00 a 20:00. Domingo (0) cerrado.
  WORK_HOURS: {
    1: [['08:00', '20:00']],
    2: [['08:00', '20:00']],
    3: [['08:00', '20:00']],
    4: [['08:00', '20:00']],
    5: [['08:00', '20:00']],
    6: [['08:00', '20:00']]
  }
};

const TARIFAS_BASE = {
  virus: 'Desde 35 €',
  formateo: 'Desde 40 € (55 € con copia)',
  componentes: 'Desde 25 € + pieza',
  ssd: 'Desde 55 € + SSD',
  limpieza_fisica: 'Desde 35 € (45 € portátil)',
  diagnostico: '15 € (descontables si repara)',
  otro: 'Bajo presupuesto previo'
};

/**
 * Ejecútala UNA vez en Apps Script (como hola@diplotech.es) para autorizar
 * todos los permisos (Calendar, Sheets, Gmail), crear la hoja CRM y verificar
 * el enlace con el calendario personal jesuscastillalacal@gmail.com.
 */
function inicializarTodo() {
  const ss = ensureSpreadsheet_();
  const cal = getCalendar_();
  const ownerNotify = getNotifyEmail_();
  const addrInfo = getExactAddressConfig_(ss, 'es');

  let personalCalOk = false;
  try {
    const personalCal = CalendarApp.getCalendarById('jesuscastillalacal@gmail.com');
    if (personalCal) {
      personalCal.getName();
      personalCalOk = true;
    }
  } catch (_) {}

  let mailQuota = -1;
  try { mailQuota = MailApp.getRemainingDailyQuota(); } catch (_) {}

  Logger.log('OK · Hoja CRM URL: ' + ss.getUrl());
  Logger.log('OK · Calendario principal: ' + cal.getName());
  Logger.log('OK · Calendario personal (jesuscastillalacal@gmail.com) conectado: ' + personalCalOk);
  Logger.log('OK · Cuota diaria MailApp disponible: ' + mailQuota);
  Logger.log('OK · Avisos internos a: ' + ownerNotify + ' (CC: ' + CONFIG.SECONDARY_NOTIFY_EMAIL + ')');
  Logger.log('OK · Dirección configurada: ' + addrInfo.address);
}

/**
 * Endpoint GET: consulta de tramos horarios libres o estado del servicio.
 */
function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'health';
    if (action === 'health') {
      return jsonResponse({ ok: true, service: 'DiploTech Booking API', timezone: CONFIG.TIMEZONE });
    }
    if (action === 'slots') {
      const dateStr = (e.parameter.date || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        return jsonResponse({ ok: false, error: 'Formato de fecha inválido (YYYY-MM-DD).' });
      }
      const slots = getAvailableSlotsForDate_(dateStr);
      return jsonResponse({ ok: true, date: dateStr, slots: slots });
    }
    return jsonResponse({ ok: false, error: 'Acción no reconocida.' });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err.message || err) });
  }
}

/**
 * Endpoint POST: creación atómica de cita presencial, llamada o consulta por correo.
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);

    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, error: 'Solicitud vacía.' });
    }

    const data = JSON.parse(e.postData.contents);
    const modo = String(data.modo || 'presencial').trim(); // 'presencial' | 'llamada' | 'correo'
    const lang = data.lang === 'en' ? 'en' : 'es';
    const servicioId = String(data.servicio_id || '').trim();
    const servicioNombre = sanitize_(data.servicio_nombre || servicioId, 140);
    const equipo = sanitize_(data.equipo || 'N/A', 80);
    const fecha = String(data.fecha || '').trim();
    const hora = String(data.hora || '').trim();
    const nombre = sanitize_(data.nombre || '', 100);
    const telefono = sanitize_(data.telefono || '', 30);
    const email = String(data.email || '').trim();
    const detalles = sanitize_(data.detalles || '', 1500);

    if (!nombre || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !detalles) {
      return jsonResponse({
        ok: false,
        error: lang === 'en'
          ? 'Please complete all required fields.'
          : 'Por favor, completa todos los campos obligatorios.'
      });
    }

    // Regla estricta: "otro" no puede reservar cita presencial en taller
    if (servicioId === 'otro' && modo === 'presencial') {
      return jsonResponse({
        ok: false,
        error: lang === 'en'
          ? 'Custom requests require a phone call or email inquiry first.'
          : 'Para otras consultas o encargos a medida, elige llamada telefónica o correo electrónico.'
      });
    }

    if (modo !== 'correo') {
      if (!telefono) {
        return jsonResponse({
          ok: false,
          error: lang === 'en'
            ? 'Phone number is required.'
            : 'El teléfono es obligatorio para citas y llamadas.'
        });
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !/^\d{2}:\d{2}$/.test(hora)) {
        return jsonResponse({
          ok: false,
          error: lang === 'en'
            ? 'Invalid date or time.'
            : 'Fecha u hora no válida.'
        });
      }
      const libres = getAvailableSlotsForDate_(fecha);
      if (libres.indexOf(hora) === -1) {
        return jsonResponse({
          ok: false,
          error: lang === 'en'
            ? 'That time slot was just taken. Please pick another time.'
            : 'Ese tramo horario acaba de ocuparse. Por favor, elige otra hora libre.'
        });
      }
    }

    const ahoraStr = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyyMMdd');
    const sufijo = Math.floor(100 + Math.random() * 900);
    const codigo = modo === 'correo'
      ? 'DT-' + ahoraStr + '-M' + sufijo
      : 'DT-' + fecha.replace(/-/g, '') + '-' + hora.replace(':', '');

    // 1. Abrir o crear la hoja CRM (y leer configuración editable de dirección/Maps)
    const ss = ensureSpreadsheet_();
    const addrInfo = getExactAddressConfig_(ss, lang);

    // 2. Crear evento en Google Calendar de hola@diplotech.es (si es cita presencial o llamada)
    if (modo === 'presencial' || modo === 'llamada') {
      const cal = getCalendar_();
      const inicio = parseLocalDateTime_(fecha, hora);
      const fin = new Date(inicio.getTime() + CONFIG.SLOT_MINUTES * 60 * 1000);
      const tituloEvento = modo === 'presencial'
        ? '[Cita Taller] ' + servicioNombre + ' — ' + nombre + ' (' + telefono + ')'
        : '[Llamada DiploTech] ' + servicioNombre + ' — Llamar a ' + nombre + ' (' + telefono + ')';

      const descEvento = [
        'Código: ' + codigo,
        'Modalidad: ' + (modo === 'presencial' ? 'Cita presencial en Salobreña' : 'Llamada telefónica'),
        'Servicio: ' + servicioNombre,
        'Tarifa orientativa: ' + (TARIFAS_BASE[servicioId] || 'A consultar'),
        modo === 'presencial' ? ('Equipo: ' + equipo) : null,
        'Cliente: ' + nombre,
        'Teléfono: ' + telefono,
        'Email: ' + email,
        '',
        'Detalles del cliente:',
        detalles
      ].filter(Boolean).join('\n');

      const opcionesEvento = { description: descEvento };
      if (modo === 'presencial') {
        opcionesEvento.location = addrInfo.hasExact ? addrInfo.address : 'Salobreña (Granada)';
      }
      cal.createEvent(tituloEvento, inicio, fin, opcionesEvento);
    }

    // 3. Registrar en Google Sheets (CRM de Taller compartido con ambas cuentas)
    const sheetUrl = appendToSheet_(ss, {
      codigo: codigo,
      modo: modo,
      fecha: fecha || '—',
      hora: hora || '—',
      nombre: nombre,
      telefono: telefono || '—',
      email: email,
      servicioId: servicioId,
      servicioNombre: servicioNombre,
      equipo: equipo,
      detalles: detalles
    });

    // 4. Enviar correos de confirmación (Cliente desde hola@diplotech.es + Aviso interno)
    sendEmails_({
      codigo: codigo,
      lang: lang,
      modo: modo,
      fecha: fecha,
      hora: hora,
      nombre: nombre,
      telefono: telefono,
      email: email,
      servicioId: servicioId,
      servicioNombre: servicioNombre,
      equipo: equipo,
      detalles: detalles,
      sheetUrl: sheetUrl,
      addrInfo: addrInfo
    });

    return jsonResponse({ ok: true, code: codigo, mode: modo });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Calcula las franjas libres reales en Europe/Madrid comprobando conflictos
 * en TODOS los calendarios de CONFIG.CONFLICT_CALENDAR_IDS (empresa + personal).
 */
function getAvailableSlotsForDate_(dateStr) {
  const dayStart = parseLocalDateTime_(dateStr, '00:00');
  const dayEnd = new Date(parseLocalDateTime_(dateStr, '23:59').getTime() + 59999);
  const dow = parseInt(Utilities.formatDate(dayStart, CONFIG.TIMEZONE, 'u'), 10) % 7;

  const tramos = CONFIG.WORK_HOURS[dow];
  if (!tramos || !tramos.length) return [];

  const ahora = new Date();
  const limiteAntelacion = new Date(ahora.getTime() + CONFIG.MIN_NOTICE_HOURS * 3600 * 1000);
  const limiteFuturo = new Date(ahora.getTime() + CONFIG.MAX_DAYS_AHEAD * 86400 * 1000);
  if (dayStart > limiteFuturo) return [];

  const ocupados = [];
  const calIds = CONFIG.CONFLICT_CALENDAR_IDS || ['primary'];
  for (let c = 0; c < calIds.length; c++) {
    try {
      const cal = calIds[c] === 'primary'
        ? CalendarApp.getDefaultCalendar()
        : CalendarApp.getCalendarById(calIds[c]);
      if (!cal) continue;
      const eventos = cal.getEvents(dayStart, dayEnd);
      for (let e = 0; e < eventos.length; e++) {
        try {
          if (eventos[e].getTransparency() === CalendarApp.EventTransparency.TRANSPARENT) {
            continue;
          }
        } catch (_) {}
        ocupados.push({
          start: eventos[e].getStartTime().getTime(),
          end: eventos[e].getEndTime().getTime()
        });
      }
    } catch (_) {}
  }

  const libres = [];
  for (let t = 0; t < tramos.length; t++) {
    const inicioTramo = parseLocalDateTime_(dateStr, tramos[t][0]);
    const finTramo = parseLocalDateTime_(dateStr, tramos[t][1]);
    let cursor = new Date(inicioTramo.getTime());

    while (cursor.getTime() + CONFIG.SLOT_MINUTES * 60000 <= finTramo.getTime()) {
      const slotStart = cursor.getTime();
      const slotEnd = slotStart + CONFIG.SLOT_MINUTES * 60000;

      if (slotStart >= limiteAntelacion.getTime()) {
        let solapa = false;
        for (let i = 0; i < ocupados.length; i++) {
          if (slotStart < ocupados[i].end && slotEnd > ocupados[i].start) {
            solapa = true;
            break;
          }
        }
        if (!solapa) {
          libres.push(Utilities.formatDate(cursor, CONFIG.TIMEZONE, 'HH:mm'));
        }
      }
      cursor = new Date(slotEnd);
    }
  }
  return libres;
}

/**
 * Crea o abre la hoja de cálculo CRM en Google Drive, garantiza ambas pestañas
 * ("Solicitudes" y "Configuración") y la comparte con las cuentas indicadas.
 */
function ensureSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  const ssId = CONFIG.SPREADSHEET_ID || props.getProperty('DIPLOTECH_SHEET_ID') || '';
  let ss = null;

  if (ssId) {
    try { ss = SpreadsheetApp.openById(ssId); } catch (_) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create(CONFIG.SPREADSHEET_NAME);
    props.setProperty('DIPLOTECH_SHEET_ID', ss.getId());
    const sh = ss.getActiveSheet();
    sh.setName(CONFIG.REQUESTS_SHEET_NAME);
    const headers = [
      'Código', 'Fecha registro', 'Tipo', 'Fecha cita/llamada', 'Hora',
      'Estado', 'Cliente', 'Teléfono', 'Email', 'Servicio exacto',
      'Equipo', 'Tarifa base', 'Descripción / Síntomas', 'Presupuesto final (€)', 'Notas internas'
    ];
    sh.appendRow(headers);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, headers.length)
      .setBackground('#1F3320')
      .setFontColor('#FFFFFF')
      .setFontWeight('bold');
  }

  let cfgSheet = ss.getSheetByName(CONFIG.CONFIG_SHEET_NAME);
  if (!cfgSheet) {
    cfgSheet = ss.insertSheet(CONFIG.CONFIG_SHEET_NAME);
    const rows = [
      ['Parámetro', 'Valor'],
      ['Dirección exacta en Salobreña (solo se envía al confirmar cita presencial)', ''],
      ['Enlace Google Maps del punto de entrega (opcional)', '']
    ];
    cfgSheet.getRange(1, 1, rows.length, 2).setValues(rows);
    cfgSheet.setFrozenRows(1);
    cfgSheet.getRange(1, 1, 1, 2)
      .setBackground('#1F3320')
      .setFontColor('#FFFFFF')
      .setFontWeight('bold');
    cfgSheet.setColumnWidth(1, 460);
    cfgSheet.setColumnWidth(2, 420);
  }

  // Compartir CRM como Editor con la cuenta personal para gestionarlo desde ambas cuentas
  const shareList = CONFIG.SHARE_SHEET_WITH || [];
  for (let i = 0; i < shareList.length; i++) {
    try { ss.addEditor(shareList[i]); } catch (_) {}
  }

  return ss;
}

/**
 * Lee la dirección privada desde la pestaña "Configuración" (B2/B3),
 * con respaldo seguro que jamás envía placeholders al cliente.
 */
function getExactAddressConfig_(ss, lang) {
  let addr = '';
  let mapsUrl = '';
  try {
    const cfgSheet = ss.getSheetByName(CONFIG.CONFIG_SHEET_NAME);
    if (cfgSheet) {
      addr = String(cfgSheet.getRange('B2').getValue() || '').trim();
      mapsUrl = String(cfgSheet.getRange('B3').getValue() || '').trim();
    }
  } catch (_) {}

  if (!addr && CONFIG.EXACT_ADDRESS && CONFIG.EXACT_ADDRESS.indexOf('[ESCRIBE') === -1) {
    addr = CONFIG.EXACT_ADDRESS.trim();
  }
  if (!mapsUrl && CONFIG.MAPS_URL) {
    mapsUrl = CONFIG.MAPS_URL.trim();
  }

  if (addr) {
    return { hasExact: true, address: addr, mapsUrl: mapsUrl };
  }
  return {
    hasExact: false,
    address: lang === 'en'
      ? 'Salobreña (18680, Granada) — For privacy, we will send you the exact street and number shortly by WhatsApp or email.'
      : 'Salobreña (18680, Granada) — Por privacidad, te enviaremos la calle y número exactos por WhatsApp o correo en breve.',
    mapsUrl: ''
  };
}

/**
 * Añade una nueva fila a la pestaña "Solicitudes" del CRM.
 */
function appendToSheet_(ss, item) {
  const sh = ss.getSheetByName(CONFIG.REQUESTS_SHEET_NAME) || ss.getSheets()[0];
  const estadoInicial = item.modo === 'presencial'
    ? 'Cita presencial confirmada'
    : (item.modo === 'llamada' ? 'Llamada agendada' : 'Consulta por correo');
  const tipoTexto = item.modo === 'presencial'
    ? 'Presencial (Taller)'
    : (item.modo === 'llamada' ? 'Llamada telefónica' : 'Correo electrónico');

  sh.appendRow([
    item.codigo,
    Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm'),
    tipoTexto,
    item.fecha,
    item.hora,
    estadoInicial,
    item.nombre,
    item.telefono,
    item.email,
    item.servicioNombre,
    item.equipo,
    TARIFAS_BASE[item.servicioId] || 'Bajo presupuesto',
    item.detalles,
    '',
    ''
  ]);

  return ss.getUrl();
}

/**
 * Envía email HTML con imagen DiploTech al cliente desde hola@diplotech.es
 * y aviso interno tanto a hola@diplotech.es como con copia a la cuenta personal.
 */
function sendEmails_(d) {
  const esEn = d.lang === 'en';
  const tarifa = TARIFAS_BASE[d.servicioId] || (esEn ? 'Custom quote' : 'Bajo presupuesto');

  let asuntoCliente = '';
  let cabeceraCliente = '';
  let bloqueLugar = '';

  if (d.modo === 'presencial') {
    asuntoCliente = esEn
      ? 'Appointment confirmed in Salobreña (' + d.codigo + ') · DiploTech'
      : 'Cita confirmada en Salobreña (' + d.codigo + ') · DiploTech';
    cabeceraCliente = esEn
      ? 'Your in-person drop-off appointment is confirmed.'
      : 'Tu cita previa de entrega en Salobreña ha quedado confirmada.';
    const mapaLink = d.addrInfo.mapsUrl
      ? '<p style="margin:8px 0 0"><a href="' + escapeHtml_(d.addrInfo.mapsUrl) + '" style="color:#3A6F2E;font-weight:bold">' +
        (esEn ? 'Open location in Google Maps →' : 'Abrir ubicación en Google Maps →') + '</a></p>'
      : '';
    bloqueLugar =
      '<div style="background:#EAF3E3;border-left:4px solid #3A6F2E;padding:14px 16px;border-radius:8px;margin:16px 0">' +
      '<strong style="color:#1F3320">' +
      (d.addrInfo.hasExact
        ? (esEn ? 'Exact drop-off address in Salobreña:' : 'Dirección exacta de entrega en Salobreña:')
        : (esEn ? 'Drop-off location in Salobreña:' : 'Lugar de entrega en Salobreña:')) +
      '</strong><br>' +
      '<span style="color:#1A231A">' + escapeHtml_(d.addrInfo.address) + '</span>' +
      mapaLink +
      '<p style="margin:8px 0 0;font-size:13px;color:#5B6658">' +
      (esEn
        ? 'Tip: if you are bringing a laptop, please bring its power charger too.'
        : 'Recuerda: si traes un ordenador portátil, incluye por favor su cargador.') +
      '</p></div>';
  } else if (d.modo === 'llamada') {
    asuntoCliente = esEn
      ? 'Phone call scheduled (' + d.codigo + ') · DiploTech'
      : 'Llamada telefónica agendada (' + d.codigo + ') · DiploTech';
    cabeceraCliente = esEn
      ? 'We have reserved your time slot. I will call your phone number (' + escapeHtml_(d.telefono) + ') from ' + CONFIG.BUSINESS_PHONE + '.'
      : 'Hemos reservado tu hueco. Te llamaré personalmente al ' + escapeHtml_(d.telefono) + ' desde el ' + CONFIG.BUSINESS_PHONE + '.';
  } else {
    asuntoCliente = esEn
      ? 'We received your inquiry (' + d.codigo + ') · DiploTech'
      : 'Hemos recibido tu consulta (' + d.codigo + ') · DiploTech';
    cabeceraCliente = esEn
      ? 'Thank you for reaching out. I will review your message and reply from hola@diplotech.es shortly.'
      : 'Gracias por escribir. Revisaré los detalles de tu consulta y te responderé personalmente desde hola@diplotech.es.';
  }

  const filaFecha = d.modo !== 'correo'
    ? '<tr><td style="padding:6px 0;color:#5B6658">' + (esEn ? 'Date & time:' : 'Fecha y hora:') + '</td><td style="padding:6px 0;font-weight:bold">' + escapeHtml_(d.fecha + ' · ' + d.hora) + '</td></tr>'
    : '';

  const htmlCliente =
    '<div style="font-family:Arial,Helvetica,sans-serif;background:#F7F5EF;padding:28px;color:#1A231A">' +
    '<div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E4DFD0;border-radius:16px;padding:28px">' +
    '<div style="display:flex;align-items:center;gap:12px;margin-bottom:18px">' +
    '<img src="https://diplotech.es/assets/logos/diplotech-128.png" width="40" height="40" alt="DiploTech" style="display:block">' +
    '<strong style="font-size:20px;color:#1A231A">DiploTech</strong></div>' +
    '<h2 style="margin:0 0 10px;color:#1F3320">' + (esEn ? 'Hello, ' : 'Hola, ') + escapeHtml_(d.nombre) + '</h2>' +
    '<p style="margin:0 0 16px;color:#5B6658;line-height:1.5">' + cabeceraCliente + '</p>' +
    bloqueLugar +
    '<table style="width:100%;border-collapse:collapse;font-size:14px;margin:14px 0">' +
    '<tr><td style="padding:6px 0;color:#5B6658">' + (esEn ? 'Reference:' : 'Referencia:') + '</td><td style="padding:6px 0;font-family:monospace;font-weight:bold">' + escapeHtml_(d.codigo) + '</td></tr>' +
    '<tr><td style="padding:6px 0;color:#5B6658">' + (esEn ? 'Service:' : 'Servicio:') + '</td><td style="padding:6px 0;font-weight:bold">' + escapeHtml_(d.servicioNombre) + ' (' + escapeHtml_(tarifa) + ')</td></tr>' +
    filaFecha +
    (d.modo === 'presencial' ? '<tr><td style="padding:6px 0;color:#5B6658">' + (esEn ? 'Device:' : 'Equipo:') + '</td><td style="padding:6px 0">' + escapeHtml_(d.equipo) + '</td></tr>' : '') +
    '</table>' +
    '<p style="font-size:13px;color:#5B6658;border-top:1px solid #E4DFD0;padding-top:14px;margin-top:18px">' +
    (esEn
      ? 'Need to reschedule? Reply directly to this email or message WhatsApp / SMS at ' + CONFIG.BUSINESS_PHONE + '.'
      : '¿Necesitas cambiar o cancelar la hora? Responde a este mismo correo o escribe por WhatsApp / SMS al ' + CONFIG.BUSINESS_PHONE + '.') +
    '</p></div></div>';

  const clientEmailOpts = {
    htmlBody: htmlCliente,
    name: CONFIG.OWNER_NAME,
    replyTo: CONFIG.OWNER_EMAIL
  };

  MailApp.sendEmail(d.email, asuntoCliente, cabeceraCliente, clientEmailOpts);

  // Aviso interno para Jesús (hola@diplotech.es + CC cuenta personal)
  const ownerNotify = getNotifyEmail_();
  const telLimpio = (d.telefono || '').replace(/\D/g, '');
  const telWa = telLimpio.length === 9 ? '34' + telLimpio : telLimpio;
  const waLink = telWa
    ? ('https://wa.me/' + telWa + '?text=' + encodeURIComponent('Hola ' + d.nombre + ', te escribo de DiploTech respecto a tu solicitud (' + d.codigo + ').'))
    : '';

  const htmlOwner =
    '<div style="font-family:Arial,sans-serif;padding:20px;color:#1A231A">' +
    '<h2 style="margin:0 0 12px;color:#1F3320">Nueva solicitud: ' + escapeHtml_(d.modo.toUpperCase()) + ' (' + escapeHtml_(d.codigo) + ')</h2>' +
    '<ul>' +
    '<li><strong>Cliente:</strong> ' + escapeHtml_(d.nombre) + '</li>' +
    '<li><strong>Teléfono:</strong> ' + escapeHtml_(d.telefono || '—') + '</li>' +
    '<li><strong>Email:</strong> ' + escapeHtml_(d.email) + '</li>' +
    '<li><strong>Servicio:</strong> ' + escapeHtml_(d.servicioNombre) + ' (' + escapeHtml_(tarifa) + ')</li>' +
    (d.modo === 'presencial' ? '<li><strong>Equipo:</strong> ' + escapeHtml_(d.equipo) + '</li>' : '') +
    (d.modo !== 'correo' ? '<li><strong>Fecha y hora:</strong> ' + escapeHtml_(d.fecha + ' ' + d.hora) + '</li>' : '') +
    '</ul>' +
    '<p><strong>Detalles enviados:</strong><br>' + escapeHtml_(d.detalles).replace(/\n/g, '<br>') + '</p>' +
    '<p style="margin-top:18px">' +
    (waLink ? '<a href="' + waLink + '" style="background:#3A6F2E;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;margin-right:10px">Abrir WhatsApp del cliente</a>' : '') +
    '<a href="' + d.sheetUrl + '" style="background:#1F3320;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Abrir hoja CRM en Google Sheets</a>' +
    '</p></div>';

  const ownerOpts = {
    htmlBody: htmlOwner,
    replyTo: d.email,
    name: 'Agenda Web DiploTech'
  };
  if (CONFIG.SECONDARY_NOTIFY_EMAIL && CONFIG.SECONDARY_NOTIFY_EMAIL !== ownerNotify) {
    ownerOpts.cc = CONFIG.SECONDARY_NOTIFY_EMAIL;
  }

  MailApp.sendEmail(
    ownerNotify,
    '[DiploTech ' + d.modo.toUpperCase() + '] ' + d.servicioNombre + ' — ' + d.nombre,
    d.detalles,
    ownerOpts
  );
}

function getNotifyEmail_() {
  try {
    const eff = Session.getEffectiveUser().getEmail();
    if (eff) return eff;
  } catch (_) {}
  try {
    const act = Session.getActiveUser().getEmail();
    if (act) return act;
  } catch (_) {}
  return CONFIG.OWNER_EMAIL;
}

function getCalendar_() {
  return CONFIG.CALENDAR_ID === 'primary'
    ? CalendarApp.getDefaultCalendar()
    : CalendarApp.getCalendarById(CONFIG.CALENDAR_ID);
}

function parseLocalDateTime_(dateStr, timeStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const utcGuess = new Date(Date.UTC(y, m - 1, d, hh, mm, 0));
  const tzStr = Utilities.formatDate(utcGuess, CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm');
  const [ty, tm, td] = tzStr.split(' ')[0].split('-').map(Number);
  const [thh, tmm] = tzStr.split(' ')[1].split(':').map(Number);
  const shownAsUtc = Date.UTC(ty, tm - 1, td, thh, tmm, 0);
  const offsetMs = shownAsUtc - utcGuess.getTime();
  return new Date(utcGuess.getTime() - offsetMs);
}

function sanitize_(str, maxLen) {
  return String(str || '').replace(/[<>]/g, '').trim().slice(0, maxLen);
}

function escapeHtml_(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
