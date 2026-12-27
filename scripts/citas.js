/**
 * DiploTech — Sistema de Citas y Consultas sincronizado en vivo con Google
 * Backend Apps Script desplegado en hola@diplotech.es (unido al calendario
 * personal jesuscastillalacal@gmail.com + hoja CRM compartida en Google Sheets).
 */
(() => {
  const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxvXVphobvcUQocqWjlgvoTOXc76aX70ER8bgD8UqFvVXAx3keZY_vle9byI3-Yrnhh/exec';

  const PHONE_WA = '34687407347';
  const EMAIL_DESTINO = 'hola@diplotech.es';
  const LANG = document.documentElement.lang === 'en' ? 'en' : 'es';

  const I18N = {
    es: {
      sundayClosed: 'Los domingos descansamos. Por favor, elige un día de lunes a sábado (08:00 a 20:00).',
      loadingSlots: 'Consultando huecos libres en Google Calendar…',
      noSlots: 'No quedan huecos libres para este día. Prueba con otra fecha o escríbenos por WhatsApp.',
      chooseDateFirst: 'Selecciona una fecha para ver las horas disponibles.',
      pickSlotError: 'Por favor, selecciona una hora disponible para tu cita o llamada.',
      invalidFormError: 'Por favor, revisa los campos marcados en rojo (detalles, nombre, teléfono, correo o casilla de privacidad).',
      invalidPhoneError: 'Introduce un número de teléfono válido (entre 7 y 15 dígitos).',
      sending: 'Procesando solicitud…',
      btnPresencial: 'Confirmar cita previa en Salobreña',
      btnLlamada: 'Confirmar llamada telefónica',
      btnCorreo: 'Enviar consulta por correo electrónico',
      detailsPresencial: 'Marca/modelo aproximado y qué le ocurre al equipo',
      detailsOtro: 'Cuéntame qué necesitas (si es un sistema a medida, indica las piezas del PC)',
      noticePresencial: '<strong>Cita presencial en Salobreña:</strong> entrega de equipo y revisión inicial. Por privacidad, recibirás la <strong>dirección exacta</strong> en tu correo electrónico al confirmarse la cita.',
      noticeLlamada: '<strong>Llamada telefónica:</strong> elige día y hora libre (L–S, 08:00 a 20:00) y te llamaré personalmente al número que indiques para estudiar tu caso y darte presupuesto.',
      noticeCorreo: '<strong>Consulta por correo electrónico:</strong> descríbeme tu proyecto o necesidad y te responderé desde <strong>hola@diplotech.es</strong> sin que tengas que desplazarte.',
      okPresencialTitle: '¡Cita previa confirmada!',
      okLlamadaTitle: '¡Llamada telefónica agendada!',
      okCorreoTitle: '¡Consulta recibida correctamente!',
      okPresencialBody: 'Hemos bloqueado tu hueco en el calendario y enviado un correo de confirmación con los detalles de entrega en Salobreña (si no aparece en Recibidos en un minuto, revisa la carpeta de Spam).',
      okLlamadaBody: 'Hemos reservado el hueco en la agenda. Te llamaré al teléfono indicado en la fecha y hora seleccionadas (revisa Spam si no ves el correo de confirmación).',
      okCorreoBody: 'He recibido tu mensaje en hola@diplotech.es y te responderé lo antes posible.',
      fallbackTitle: 'Solicitud preparada para confirmar',
      fallbackBody: 'Tu solicitud está lista con todos los detalles. Pulsa uno de los botones siguientes para enviarla directamente a DiploTech:',
      sendEmailNow: 'Enviar ahora por correo',
      sendWaNow: 'Confirmar por WhatsApp',
      refLabel: 'Referencia:',
      netError: 'No se pudo conectar con el servidor de citas. Puedes terminar de enviarla en un clic por WhatsApp o correo:'
    },
    en: {
      sundayClosed: 'We are closed on Sundays. Please pick a day Monday through Saturday (08:00 to 20:00).',
      loadingSlots: 'Checking live availability in Google Calendar…',
      noSlots: 'No free slots left on this date. Please try another day or message us on WhatsApp.',
      chooseDateFirst: 'Select a date to see available times.',
      pickSlotError: 'Please choose an available time slot.',
      invalidFormError: 'Please review the fields highlighted in red (details, name, phone, email, or privacy checkbox).',
      invalidPhoneError: 'Please enter a valid phone number (7 to 15 digits).',
      sending: 'Submitting request…',
      btnPresencial: 'Confirm in-person appointment in Salobreña',
      btnLlamada: 'Confirm phone call',
      btnCorreo: 'Send inquiry by email',
      detailsPresencial: 'Approximate brand/model and what is happening with the computer',
      detailsOtro: 'Describe what you need (for custom OS setups, please list your PC specs)',
      noticePresencial: '<strong>In-person drop-off in Salobreña:</strong> for privacy, you will receive the <strong>exact street address</strong> by email as soon as your appointment is confirmed.',
      noticeLlamada: '<strong>Phone consultation:</strong> pick an available slot (Mon–Sat, 08:00–20:00) and I will call your phone number to assess feasibility and pricing.',
      noticeCorreo: '<strong>Email inquiry:</strong> describe your project or question and I will reply from <strong>hola@diplotech.es</strong> — no trip required.',
      okPresencialTitle: 'Appointment confirmed!',
      okLlamadaTitle: 'Phone call scheduled!',
      okCorreoTitle: 'Inquiry received!',
      okPresencialBody: 'Your slot is booked in our calendar and a confirmation email with the Salobreña drop-off details is on its way (if not in Inbox within a minute, please check your Spam folder).',
      okLlamadaBody: 'Your call is scheduled. I will phone you at the chosen date and time (please check Spam if you do not see the confirmation email).',
      okCorreoBody: 'Your message has been sent to hola@diplotech.es and I will reply shortly.',
      fallbackTitle: 'Request ready to send',
      fallbackBody: 'All your booking details are formatted and ready. Click below to send directly to DiploTech:',
      sendEmailNow: 'Send via Email',
      sendWaNow: 'Confirm via WhatsApp',
      refLabel: 'Reference:',
      netError: 'Could not reach the booking endpoint. You can send your pre-filled request in one click via WhatsApp or email:'
    }
  }[LANG];

  // ---------- 1. Selector Dual Accesible (Tabs) ----------
  const tablist = document.querySelector('.selector-dual[role="tablist"]');
  if (tablist) {
    const tabs = [...tablist.querySelectorAll('[role="tab"]')];
    const panels = tabs.map(t => document.getElementById(t.dataset.panel));

    const activateTab = (nextTab, moveFocus = false) => {
      tabs.forEach((tab, idx) => {
        const selected = tab === nextTab;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        const panel = panels[idx];
        if (!panel) return;
        if (selected) {
          panel.removeAttribute('hidden');
        } else {
          panel.setAttribute('hidden', 'until-found');
        }
      });
      if (moveFocus) nextTab.focus();
    };

    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => activateTab(tab, false));
      tab.addEventListener('keydown', (e) => {
        let targetIdx = null;
        if (e.key === 'ArrowRight') targetIdx = (idx + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') targetIdx = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') targetIdx = 0;
        else if (e.key === 'End') targetIdx = tabs.length - 1;
        if (targetIdx !== null) {
          e.preventDefault();
          activateTab(tabs[targetIdx], true);
        }
      });
      if (panels[idx]) {
        panels[idx].addEventListener('beforematch', () => activateTab(tab, false));
      }
    });
  }

  // ---------- 2. Formulario de Citas y Consultas ----------
  const form = document.getElementById('formCita');
  if (!form) return;

  const bloqueEquipo = document.getElementById('bloqueEquipo');
  const bloqueViaOtro = document.getElementById('bloqueViaOtro');
  const bloqueAgenda = document.getElementById('bloqueAgenda');
  const avisoModo = document.getElementById('avisoModoCita');
  const labelDetalles = document.getElementById('labelDetalles');
  const inputFecha = document.getElementById('citaFecha');
  const contenedorHoras = document.getElementById('contenedorHoras');
  const inputTelefono = document.getElementById('citaTelefono');
  const reqTelefono = document.getElementById('reqTelefono');
  const btnSubmit = document.getElementById('btnEnviarCita');
  const cajaResultado = document.getElementById('citaResultado');

  const hoy = new Date();
  const fmtDate = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  const fechaInicial = new Date(hoy);
  if (fechaInicial.getHours() >= 18) fechaInicial.setDate(fechaInicial.getDate() + 1);
  if (fechaInicial.getDay() === 0) fechaInicial.setDate(fechaInicial.getDate() + 1);
  const fechaMax = new Date(hoy);
  fechaMax.setDate(fechaMax.getDate() + 28);

  inputFecha.min = fmtDate(hoy);
  inputFecha.max = fmtDate(fechaMax);
  inputFecha.value = fmtDate(fechaInicial);

  function obtenerModoActual() {
    const srv = form.querySelector('input[name="servicio"]:checked');
    const esOtro = srv && srv.value === 'otro';
    if (!esOtro) return 'presencial';
    const via = form.querySelector('input[name="via_otro"]:checked');
    return via ? via.value : 'llamada';
  }

  function generarSlotsLocales(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const fecha = new Date(y, m - 1, d);
    if (fecha.getDay() === 0) return { closed: true, slots: [] };
    const ahoraMas2h = new Date(Date.now() + 2 * 60 * 60 * 1000);
    const slots = [];
    for (let h = 8; h < 20; h++) {
      for (const min of [0, 30]) {
        const slotDate = new Date(y, m - 1, d, h, min, 0);
        if (slotDate > ahoraMas2h) {
          slots.push(`${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`);
        }
      }
    }
    return { closed: false, slots };
  }

  function renderizarHoras(slots, preselect = '') {
    contenedorHoras.innerHTML = '';
    if (!slots.length) {
      contenedorHoras.innerHTML = `<p class="horas-estado">${I18N.noSlots}</p>`;
      return;
    }
    const grid = document.createElement('div');
    grid.className = 'horas-grid';
    slots.forEach((hora, i) => {
      const label = document.createElement('label');
      label.className = 'hora-btn';
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'hora';
      radio.value = hora;
      if ((preselect && preselect === hora) || (!preselect && i === 0)) {
        radio.checked = true;
      }
      const span = document.createElement('span');
      span.textContent = hora;
      label.append(radio, span);
      grid.append(label);
    });
    contenedorHoras.append(grid);
  }

  let abortCtrl = null;
  async function cargarHorasDisponibles() {
    const dateStr = inputFecha.value;
    if (!dateStr) {
      contenedorHoras.innerHTML = `<p class="horas-estado">${I18N.chooseDateFirst}</p>`;
      return;
    }
    const [y, m, d] = dateStr.split('-').map(Number);
    const diaSemana = new Date(y, m - 1, d).getDay();
    if (diaSemana === 0) {
      contenedorHoras.innerHTML = `<p class="horas-estado">${I18N.sundayClosed}</p>`;
      return;
    }

    if (!APPS_SCRIPT_URL) {
      renderizarHoras(generarSlotsLocales(dateStr).slots);
      return;
    }

    if (abortCtrl) abortCtrl.abort();
    abortCtrl = new AbortController();
    contenedorHoras.innerHTML = `<p class="horas-estado">${I18N.loadingSlots}</p>`;

    try {
      const url = `${APPS_SCRIPT_URL}?action=slots&date=${encodeURIComponent(dateStr)}`;
      const res = await fetch(url, { method: 'GET', credentials: 'omit', redirect: 'follow', signal: abortCtrl.signal });
      const data = await res.json();
      if (data && Array.isArray(data.slots)) {
        renderizarHoras(data.slots);
      } else {
        renderizarHoras(generarSlotsLocales(dateStr).slots);
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      renderizarHoras(generarSlotsLocales(dateStr).slots);
    }
  }

  function actualizarFlujoFormulario() {
    const modo = obtenerModoActual();
    const esOtro = form.querySelector('input[name="servicio"]:checked')?.value === 'otro';

    bloqueEquipo.hidden = esOtro;
    bloqueEquipo.disabled = esOtro;
    bloqueViaOtro.hidden = !esOtro;
    bloqueViaOtro.disabled = !esOtro;
    bloqueAgenda.hidden = modo === 'correo';
    bloqueAgenda.disabled = modo === 'correo';
    inputFecha.required = modo !== 'correo';

    if (modo === 'presencial') {
      avisoModo.innerHTML = I18N.noticePresencial;
      labelDetalles.firstChild.textContent = I18N.detailsPresencial + ' ';
      btnSubmit.textContent = I18N.btnPresencial;
      inputTelefono.required = true;
      if (reqTelefono) reqTelefono.hidden = false;
    } else if (modo === 'llamada') {
      avisoModo.innerHTML = I18N.noticeLlamada;
      labelDetalles.firstChild.textContent = I18N.detailsOtro + ' ';
      btnSubmit.textContent = I18N.btnLlamada;
      inputTelefono.required = true;
      if (reqTelefono) reqTelefono.hidden = false;
    } else {
      avisoModo.innerHTML = I18N.noticeCorreo;
      labelDetalles.firstChild.textContent = I18N.detailsOtro + ' ';
      btnSubmit.textContent = I18N.btnCorreo;
      inputTelefono.required = false;
      if (reqTelefono) reqTelefono.hidden = true;
    }

    validarTelefono();

    if (modo !== 'correo' && !contenedorHoras.querySelector('input[name="hora"]')) {
      cargarHorasDisponibles();
    }
  }

  form.querySelectorAll('input[name="servicio"], input[name="via_otro"]').forEach(r => {
    r.addEventListener('change', actualizarFlujoFormulario);
  });
  inputFecha.addEventListener('change', cargarHorasDisponibles);

  document.querySelectorAll('[data-select-service]').forEach(btn => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.selectService;
      const via = btn.dataset.selectVia;
      const radio = form.querySelector(`input[name="servicio"][value="${val}"]`);
      if (radio) {
        radio.checked = true;
        if (via) {
          const viaRadio = form.querySelector(`input[name="via_otro"][value="${via}"]`);
          if (viaRadio) viaRadio.checked = true;
        }
        actualizarFlujoFormulario();
      }
      const seccionCita = document.getElementById(LANG === 'en' ? 'booking' : 'cita');
      if (seccionCita) {
        seccionCita.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => {
          const foco = val === 'otro'
            ? form.querySelector('input[name="via_otro"]:checked')
            : document.getElementById('citaDetalles');
          if (foco) foco.focus({ preventScroll: true });
        }, 450);
      }
    });
  });

  // Normalización y validación tolerante del teléfono (elimina caracteres bidi de WhatsApp)
  const limpiarInvisibles = (val) => val.replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '');
  function validarTelefono() {
    const raw = limpiarInvisibles(inputTelefono.value);
    if (raw !== inputTelefono.value) inputTelefono.value = raw;
    const trimmed = raw.trim();
    if (!trimmed) {
      inputTelefono.setCustomValidity('');
      return;
    }
    const permitido = /^[0-9+\s().\-]+$/.test(trimmed);
    const digits = trimmed.replace(/\D/g, '');
    if (!permitido || digits.length < 7 || digits.length > 15) {
      inputTelefono.setCustomValidity(I18N.invalidPhoneError);
    } else {
      inputTelefono.setCustomValidity('');
    }
  }
  inputTelefono.addEventListener('input', validarTelefono);
  inputTelefono.addEventListener('blur', validarTelefono);

  // ---------- 3. Sincronización Accesible de Validación (:user-invalid + ARIA) ----------
  const announcer = document.createElement('div');
  announcer.setAttribute('aria-live', 'polite');
  announcer.className = 'visually-hidden';
  document.body.append(announcer);

  const linkError = (el, shown) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(id => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
    else el.removeAttribute('aria-describedby');
  };

  const syncAria = (el) => {
    if (!el.matches?.('input, select, textarea')) return;
    const invalid = el.matches(':user-invalid') || el.classList.contains('user-invalid-fallback');
    el.setAttribute('aria-invalid', invalid ? 'true' : 'false');
    linkError(el, invalid);
  };

  form.querySelectorAll('input, select, textarea').forEach(el => {
    el.setAttribute('aria-invalid', 'false');
    el.addEventListener('blur', () => {
      if (el.type === 'checkbox') el.classList.toggle('user-invalid-fallback', !el.validity.valid);
      else if (el.value !== '') el.classList.toggle('user-invalid-fallback', !el.validity.valid);
      syncAria(el);
    });
    el.addEventListener('change', () => {
      if (el.validity.valid) el.classList.remove('user-invalid-fallback');
      syncAria(el);
    });
    el.addEventListener('input', () => {
      if (el.validity.valid) el.classList.remove('user-invalid-fallback');
      syncAria(el);
    });
    el.addEventListener('invalid', () => {
      el.classList.add('user-invalid-fallback');
      syncAria(el);
    });
  });

  // ---------- 4. Envío a Google Apps Script ----------
  function construirEnlacesDirectos(payload, codigo) {
    const lineas = [
      `Hola Jesús, solicito ${payload.modo === 'presencial' ? 'cita previa en Salobreña' : (payload.modo === 'llamada' ? 'una llamada telefónica' : 'información por correo')} (${codigo}):`,
      `• Servicio: ${payload.servicio_nombre}`,
      payload.modo === 'presencial' ? `• Equipo: ${payload.equipo}` : null,
      payload.modo !== 'correo' ? `• Fecha y hora: ${payload.fecha} a las ${payload.hora}` : null,
      `• Nombre: ${payload.nombre}`,
      payload.telefono ? `• Teléfono: ${payload.telefono}` : null,
      `• Email: ${payload.email}`,
      `• Detalles: ${payload.detalles}`
    ].filter(Boolean).join('\n');

    const asunto = `[DiploTech ${codigo}] ${payload.servicio_nombre} — ${payload.nombre}`;
    return {
      mailto: `mailto:${EMAIL_DESTINO}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(lineas)}`,
      wa: `https://wa.me/${PHONE_WA}?text=${encodeURIComponent(lineas)}`
    };
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    cajaResultado.hidden = true;
    cajaResultado.classList.remove('cita-resultado--error');

    if (form.elements.dt_verif_hp?.value) return;

    validarTelefono();

    if (!form.checkValidity()) {
      const controles = [...form.querySelectorAll('input, select, textarea')].filter(el => !el.disabled && el.type !== 'hidden');
      let firstInvalid = null;
      controles.forEach(el => {
        if (!el.validity.valid) {
          el.classList.add('user-invalid-fallback');
          syncAria(el);
          if (!firstInvalid) firstInvalid = el;
        }
      });
      cajaResultado.classList.add('cita-resultado--error');
      cajaResultado.innerHTML = `<p><strong>${I18N.invalidFormError}</strong></p>`;
      cajaResultado.hidden = false;
      announcer.textContent = I18N.invalidFormError;
      if (firstInvalid) {
        firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
        firstInvalid.focus({ preventScroll: true });
      }
      return;
    }

    const modo = obtenerModoActual();
    const horaElegida = form.querySelector('input[name="hora"]:checked')?.value || '';
    if (modo !== 'correo' && !horaElegida) {
      cajaResultado.classList.add('cita-resultado--error');
      cajaResultado.innerHTML = `<p><strong>${I18N.pickSlotError}</strong></p>`;
      cajaResultado.hidden = false;
      announcer.textContent = I18N.pickSlotError;
      inputFecha.focus();
      return;
    }

    const srvRadio = form.querySelector('input[name="servicio"]:checked');
    const servicioNombre = srvRadio?.closest('.opcion-card')?.querySelector('.opcion-card__titulo')?.textContent?.trim() || srvRadio.value;
    const equipoVal = form.querySelector('input[name="equipo"]:checked')?.value || 'N/A';

    const payload = {
      lang: LANG,
      modo,
      servicio_id: srvRadio.value,
      servicio_nombre: servicioNombre,
      equipo: modo === 'presencial' ? equipoVal : 'Consulta',
      fecha: modo !== 'correo' ? inputFecha.value : '',
      hora: modo !== 'correo' ? horaElegida : '',
      nombre: form.elements.nombre.value.trim(),
      telefono: form.elements.telefono.value.trim(),
      email: form.elements.email.value.trim(),
      detalles: form.elements.detalles.value.trim()
    };

    const codigoLocal = `DT-${inputFecha.value.replace(/-/g, '')}-${(horaElegida || 'MAIL').replace(':', '')}`;

    if (!APPS_SCRIPT_URL) {
      const links = construirEnlacesDirectos(payload, codigoLocal);
      cajaResultado.innerHTML = `
        <h3>${I18N.fallbackTitle}</h3>
        <p>${I18N.fallbackBody}</p>
        <p>${I18N.refLabel} <span class="cita-codigo">${codigoLocal}</span></p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px">
          <a class="boton boton--verde" href="${links.wa}" target="_blank" rel="noopener">${I18N.sendWaNow}</a>
          <a class="boton boton--fantasma" href="${links.mailto}">${I18N.sendEmailNow}</a>
        </div>
      `;
      cajaResultado.hidden = false;
      cajaResultado.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }

    const textoOriginalBtn = btnSubmit.textContent;
    btnSubmit.disabled = true;
    btnSubmit.textContent = I18N.sending;

    try {
      const res = await fetch(APPS_SCRIPT_URL, {
        method: 'POST',
        credentials: 'omit',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
      const raw = await res.text();
      let out;
      try {
        out = JSON.parse(raw);
      } catch (_) {
        throw new Error(I18N.netError);
      }

      if (!out.ok) {
        throw new Error(out.error || 'Booking error');
      }

      const titulo = modo === 'presencial'
        ? I18N.okPresencialTitle
        : (modo === 'llamada' ? I18N.okLlamadaTitle : I18N.okCorreoTitle);
      const cuerpo = modo === 'presencial'
        ? I18N.okPresencialBody
        : (modo === 'llamada' ? I18N.okLlamadaBody : I18N.okCorreoBody);

      cajaResultado.innerHTML = `
        <h3>${titulo}</h3>
        <p>${cuerpo}</p>
        <p>${I18N.refLabel} <span class="cita-codigo">${out.code || codigoLocal}</span></p>
      `;
      cajaResultado.hidden = false;
      announcer.textContent = titulo;
      form.reset();
      inputFecha.value = fmtDate(fechaInicial);
      actualizarFlujoFormulario();
      cargarHorasDisponibles();
    } catch (err) {
      const links = construirEnlacesDirectos(payload, codigoLocal);
      cajaResultado.classList.add('cita-resultado--error');
      cajaResultado.innerHTML = `
        <p><strong>${err.message && err.message !== 'Failed to fetch' ? err.message : I18N.netError}</strong></p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px">
          <a class="boton boton--verde" href="${links.wa}" target="_blank" rel="noopener">${I18N.sendWaNow}</a>
          <a class="boton boton--fantasma" href="${links.mailto}">${I18N.sendEmailNow}</a>
        </div>
      `;
      cajaResultado.hidden = false;
    } finally {
      btnSubmit.disabled = false;
      actualizarFlujoFormulario();
      if (btnSubmit.textContent === I18N.sending) btnSubmit.textContent = textoOriginalBtn;
    }
  });

  actualizarFlujoFormulario();
})();
