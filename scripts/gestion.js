/**
 * DiploTech — Panel Privado de Gestión de Citas y Taller
 * Autenticación verificada exclusivamente en servidor (Google Apps Script)
 * mediante SHA-256 + salt en PropertiesService. Cero secretos en frontend.
 */
(() => {
  const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxvXVphobvcUQocqWjlgvoTOXc76aX70ER8bgD8UqFvVXAx3keZY_vle9byI3-Yrnhh/exec';
  const STORAGE_KEY = 'dt_admin_token';
  const ALL_SLOTS = [];
  for (let h = 8; h < 20; h++) {
    ALL_SLOTS.push(`${String(h).padStart(2, '0')}:00`);
    ALL_SLOTS.push(`${String(h).padStart(2, '0')}:30`);
  }

  let authToken = sessionStorage.getItem(STORAGE_KEY) || localStorage.getItem(STORAGE_KEY) || '';
  let currentUser = '';
  let bookings = [];
  let settings = { exactAddress: '', mapsUrl: '', sheetUrl: '' };
  let activeFilter = 'activas';
  let editingItem = null;

  const vistaLogin = document.getElementById('vistaLogin');
  const vistaPanel = document.getElementById('vistaPanel');
  const formLogin = document.getElementById('formLogin');
  const loginUsuario = document.getElementById('loginUsuario');
  const loginClave = document.getElementById('loginClave');
  const loginRecordar = document.getElementById('loginRecordar');
  const btnToggleClave = document.getElementById('btnToggleClave');
  const btnLogin = document.getElementById('btnLogin');
  const loginError = document.getElementById('loginError');

  const usuarioActivo = document.getElementById('usuarioActivo');
  const panelAviso = document.getElementById('panelAviso');
  const enlaceSheets = document.getElementById('enlaceSheets');
  const tbodyCitas = document.getElementById('tbodyCitas');
  const buscarCitas = document.getElementById('buscarCitas');

  const dialogEditar = document.getElementById('dialogEditarCita');
  const dialogNuevo = document.getElementById('dialogNuevaCita');
  const dialogAjustes = document.getElementById('dialogAjustes');

  // ---------- Helpers ----------
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function saveToken(token, remember) {
    authToken = token;
    sessionStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY);
    if (token) {
      if (remember) localStorage.setItem(STORAGE_KEY, token);
      else sessionStorage.setItem(STORAGE_KEY, token);
    }
  }

  function showNotice(msg, isError = false) {
    panelAviso.textContent = msg;
    panelAviso.className = isError ? 'panel-aviso panel-aviso--error' : 'panel-aviso';
    panelAviso.hidden = false;
    clearTimeout(showNotice._t);
    showNotice._t = setTimeout(() => { panelAviso.hidden = true; }, 5000);
  }

  function showLoginView(errMsg = '') {
    saveToken('', false);
    vistaPanel.hidden = true;
    vistaLogin.hidden = false;
    if (errMsg) {
      loginError.textContent = errMsg;
      loginError.hidden = false;
    } else {
      loginError.hidden = true;
    }
  }

  function showPanelView(user) {
    currentUser = user || currentUser || 'hola@diplotech.es';
    usuarioActivo.textContent = currentUser;
    vistaLogin.hidden = true;
    vistaPanel.hidden = false;
  }

  async function apiPost(payload) {
    const res = await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      credentials: 'omit',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    const raw = await res.text();
    let json;
    try {
      json = JSON.parse(raw);
    } catch (_) {
      throw new Error('El servidor devolvió una respuesta inesperada. Comprueba que Code.gs Versión 3 está desplegado.');
    }
    if (json && json.authRequired) {
      showLoginView(json.error || 'Tu sesión ha caducado. Vuelve a iniciar sesión.');
      throw new Error('AUTH_REQUIRED');
    }
    return json;
  }

  async function fetchSlots(dateStr) {
    if (!dateStr) return [];
    const res = await fetch(`${APPS_SCRIPT_URL}?action=slots&date=${encodeURIComponent(dateStr)}`, {
      method: 'GET',
      credentials: 'omit',
      redirect: 'follow'
    });
    const json = await res.json();
    return (json && Array.isArray(json.slots)) ? json.slots : [];
  }

  function normalizeStateKey(estado) {
    const e = String(estado || '').toLowerCase();
    if (e.includes('cancel')) return 'cancelada';
    if (e.includes('entregad') || e.includes('cerrad')) return 'cerrada';
    if (e.includes('listo')) return 'listo';
    if (e.includes('diagn') || e.includes('reparac') || e.includes('presupuesto')) return 'taller';
    if (e.includes('correo')) return 'correo';
    return 'confirmada';
  }

  function waUrl(tel, nombre, codigo) {
    const clean = String(tel || '').replace(/\D/g, '');
    if (!clean || clean.length < 7) return '';
    const full = clean.length === 9 ? '34' + clean : clean;
    const msg = `Hola ${nombre || ''}, te escribo de DiploTech sobre tu solicitud ${codigo}.`;
    return `https://wa.me/${full}?text=${encodeURIComponent(msg)}`;
  }

  // ---------- Render ----------
  function renderKPIs() {
    const hoy = todayStr();
    let proximas = 0, hoyCount = 0, taller = 0, listos = 0;
    bookings.forEach(item => {
      const k = normalizeStateKey(item.estado);
      if (k !== 'cancelada' && k !== 'cerrada') {
        if (item.fecha && /^\d{4}-\d{2}-\d{2}$/.test(item.fecha) && item.fecha >= hoy) {
          proximas++;
        }
        if (item.fecha === hoy) hoyCount++;
      }
      if (k === 'taller') taller++;
      if (k === 'listo') listos++;
    });
    document.getElementById('kpiProximas').textContent = String(proximas);
    document.getElementById('kpiHoySub').textContent = `${hoyCount} para hoy`;
    document.getElementById('kpiTaller').textContent = String(taller);
    document.getElementById('kpiListos').textContent = String(listos);
    document.getElementById('kpiTotal').textContent = String(bookings.length);
  }

  function getFilteredItems() {
    const hoy = todayStr();
    const q = buscarCitas.value.trim().toLowerCase();
    return bookings.filter(item => {
      const k = normalizeStateKey(item.estado);
      if (activeFilter === 'activas' && (k === 'cancelada' || k === 'cerrada')) return false;
      if (activeFilter === 'hoy' && item.fecha !== hoy) return false;
      if (activeFilter === 'en_taller' && k !== 'taller') return false;
      if (activeFilter === 'listos' && k !== 'listo') return false;
      if (activeFilter === 'cerradas' && k !== 'cerrada') return false;
      if (activeFilter === 'canceladas' && k !== 'cancelada') return false;

      if (q) {
        const hay = [item.codigo, item.nombre, item.telefono, item.email, item.servicio, item.equipo, item.detalles, item.notas, item.fecha]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderTable() {
    const list = getFilteredItems();
    if (!list.length) {
      tbodyCitas.innerHTML = '<tr><td colspan="6" class="tabla-vacia">No hay solicitudes que coincidan con este filtro.</td></tr>';
      return;
    }

    tbodyCitas.innerHTML = list.map(item => {
      const stateKey = normalizeStateKey(item.estado);
      const wa = waUrl(item.telefono, item.nombre, item.codigo);
      const telClean = String(item.telefono || '').replace(/[^\d+]/g, '');
      const hasTel = telClean.length >= 7;
      const hasEmail = item.email && item.email !== '—' && item.email.includes('@');
      const fechaMostrar = item.fecha && item.fecha !== '—'
        ? `${esc(item.fecha)}${item.hora && item.hora !== '—' ? ' · ' + esc(item.hora) : ''}`
        : 'Sin cita física';

      return `
        <tr>
          <th scope="row">
            <span class="cita-codigo-mini">${esc(item.codigo)}</span>
            <span class="celda-sub">${fechaMostrar}</span>
            <span class="celda-tipo">${esc(item.tipo)}</span>
          </th>
          <td>
            <strong class="celda-titulo">${esc(item.nombre)}</strong>
            <div class="contacto-chips">
              ${wa ? `<a href="${esc(wa)}" target="_blank" rel="noopener" class="mini-chip">WhatsApp ↗</a>` : ''}
              ${hasTel ? `<a href="tel:${esc(telClean)}" class="mini-chip">${esc(item.telefono)}</a>` : ''}
              ${hasEmail ? `<a href="mailto:${esc(item.email)}" class="mini-chip">${esc(item.email)}</a>` : ''}
            </div>
          </td>
          <td>
            <strong class="celda-titulo">${esc(item.servicio)}</strong>
            <span class="celda-sub">${esc(item.equipo)}${item.tarifa ? ' · ' + esc(item.tarifa) : ''}</span>
            <span class="celda-desc" title="${esc(item.detalles)}">${esc(item.detalles)}</span>
          </td>
          <td>
            <span class="estado-badge estado-badge--${stateKey}">${esc(item.estado)}</span>
          </td>
          <td>
            <span class="celda-presup">${item.presupuesto ? esc(item.presupuesto) : '—'}</span>
            ${item.notas ? `<span class="celda-nota" title="${esc(item.notas)}">📝 ${esc(item.notas)}</span>` : ''}
          </td>
          <td>
            <button type="button" class="boton boton--suave btn-fila" data-edit-code="${esc(item.codigo)}">Gestionar</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  async function loadBookings(showSpinner = true) {
    if (showSpinner) {
      tbodyCitas.innerHTML = '<tr><td colspan="6" class="tabla-vacia">Cargando solicitudes…</td></tr>';
    }
    try {
      const out = await apiPost({ action: 'admin_list', token: authToken });
      if (!out.ok) throw new Error(out.error || 'No se pudieron cargar las citas.');
      bookings = Array.isArray(out.items) ? out.items : [];
      settings = out.settings || settings;
      if (settings.sheetUrl) enlaceSheets.href = settings.sheetUrl;
      showPanelView(out.user);
      renderKPIs();
      renderTable();
    } catch (err) {
      if (err.message === 'AUTH_REQUIRED') return;
      tbodyCitas.innerHTML = `<tr><td colspan="6" class="tabla-vacia">${esc(err.message)}</td></tr>`;
      showNotice(err.message, true);
    }
  }

  // ---------- Login / Logout ----------
  btnToggleClave.addEventListener('click', () => {
    const show = loginClave.type === 'password';
    loginClave.type = show ? 'text' : 'password';
    btnToggleClave.textContent = show ? 'Ocultar' : 'Mostrar';
    btnToggleClave.setAttribute('aria-pressed', String(show));
    loginClave.focus();
  });

  formLogin.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.hidden = true;
    const username = loginUsuario.value.trim();
    const password = loginClave.value;
    if (!username || !password) {
      loginError.textContent = 'Introduce usuario y contraseña.';
      loginError.hidden = false;
      return;
    }

    btnLogin.disabled = true;
    btnLogin.textContent = 'Verificando…';
    try {
      const out = await apiPost({ action: 'admin_login', username, password });
      if (!out.ok) {
        loginError.textContent = out.error || 'Usuario o contraseña incorrectos.';
        loginError.hidden = false;
        loginClave.select();
        return;
      }
      saveToken(out.token, loginRecordar.checked);
      loginClave.value = '';
      await loadBookings(true);
    } catch (err) {
      if (err.message !== 'AUTH_REQUIRED') {
        loginError.textContent = err.message || 'No se pudo conectar con el servidor.';
        loginError.hidden = false;
      }
    } finally {
      btnLogin.disabled = false;
      btnLogin.textContent = 'Iniciar sesión en el panel';
    }
  });

  document.getElementById('btnSalir').addEventListener('click', async () => {
    const oldToken = authToken;
    showLoginView();
    if (oldToken) {
      try { await apiPost({ action: 'admin_logout', token: oldToken }); } catch (_) {}
    }
  });

  // ---------- Dialog Helpers ----------
  document.querySelectorAll('[data-close-dialog]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.closeDialog)?.close();
    });
  });

  [dialogEditar, dialogNuevo, dialogAjustes].forEach(dlg => {
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg.close();
    });
  });

  function populateHoraSelect(sel, selectedVal, slotList = ALL_SLOTS, allowDash = true) {
    const opts = [];
    if (allowDash) opts.push('<option value="—">—</option>');
    const merged = [...slotList];
    if (selectedVal && selectedVal !== '—' && !merged.includes(selectedVal)) {
      merged.unshift(selectedVal);
    }
    merged.forEach(s => {
      opts.push(`<option value="${esc(s)}">${esc(s)}</option>`);
    });
    sel.innerHTML = opts.join('');
    sel.value = selectedVal && opts.some(o => o.includes(`value="${esc(selectedVal)}"`)) ? selectedVal : (merged[0] || '—');
  }

  // ---------- Edit Modal ----------
  function openEditModal(codigo) {
    const item = bookings.find(b => b.codigo === codigo);
    if (!item) return;
    editingItem = item;

    document.getElementById('tituloEditarCita').textContent = `${item.codigo} · ${item.nombre}`;
    document.getElementById('editResumen').innerHTML = `
      <p><strong>${esc(item.servicio)}</strong> (${esc(item.tipo)} · ${esc(item.equipo)})</p>
      <p>${esc(item.telefono || '—')} · ${esc(item.email || '—')}</p>
      <p class="dt-dialog__detalles">${esc(item.detalles)}</p>
    `;
    document.getElementById('editEstado').value = item.estado;
    document.getElementById('editPresupuesto').value = item.presupuesto || '';
    document.getElementById('editNotas').value = item.notas || '';
    document.getElementById('editNotificarCliente').checked = false;
    document.getElementById('editHuecosInfo').textContent = '';
    document.getElementById('editError').hidden = true;

    const esCorreo = item.tipo === 'Correo electrónico';
    document.getElementById('editBloqueFechaHora').hidden = esCorreo;
    document.getElementById('editSlotHelper').hidden = esCorreo;
    document.getElementById('editFecha').value = /^\d{4}-\d{2}-\d{2}$/.test(item.fecha) ? item.fecha : '';
    populateHoraSelect(document.getElementById('editHora'), item.hora || '—', ALL_SLOTS, true);

    dialogEditar.showModal();
  }

  tbodyCitas.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-edit-code]');
    if (btn) openEditModal(btn.dataset.editCode);
  });

  document.getElementById('btnVerHuecosEdit').addEventListener('click', async () => {
    const f = document.getElementById('editFecha').value;
    const info = document.getElementById('editHuecosInfo');
    if (!f) { info.textContent = 'Elige primero una fecha.'; return; }
    info.textContent = 'Consultando Calendar…';
    try {
      const libres = await fetchSlots(f);
      if (!libres.length) {
        info.textContent = 'Sin huecos libres ese día (domingo o completo).';
      } else {
        info.textContent = `${libres.length} huecos libres: ${libres.slice(0, 6).join(', ')}${libres.length > 6 ? '…' : ''}`;
        populateHoraSelect(document.getElementById('editHora'), document.getElementById('editHora').value, libres, true);
      }
    } catch (_) {
      info.textContent = 'No se pudo consultar la disponibilidad.';
    }
  });

  async function saveEditedBooking(overrideEstado = null) {
    if (!editingItem) return;
    const errBox = document.getElementById('editError');
    errBox.hidden = true;

    const estado = overrideEstado || document.getElementById('editEstado').value;
    const esCorreo = editingItem.tipo === 'Correo electrónico';
    const payload = {
      action: 'admin_update',
      token: authToken,
      codigo: editingItem.codigo,
      estado,
      fecha: esCorreo ? '—' : (document.getElementById('editFecha').value || '—'),
      hora: esCorreo ? '—' : (document.getElementById('editHora').value || '—'),
      presupuesto: document.getElementById('editPresupuesto').value.trim(),
      notas: document.getElementById('editNotas').value.trim(),
      notifyClient: document.getElementById('editNotificarCliente').checked
    };

    const btnSave = document.getElementById('btnGuardarCita');
    const btnCancel = document.getElementById('btnCancelarCita');
    btnSave.disabled = true;
    btnCancel.disabled = true;
    try {
      const out = await apiPost(payload);
      if (!out.ok) throw new Error(out.error || 'No se pudo guardar el cambio.');
      dialogEditar.close();
      showNotice(`Solicitud ${editingItem.codigo} actualizada (${estado}).`);
      await loadBookings(false);
    } catch (err) {
      if (err.message === 'AUTH_REQUIRED') return;
      errBox.textContent = err.message;
      errBox.hidden = false;
    } finally {
      btnSave.disabled = false;
      btnCancel.disabled = false;
    }
  }

  document.getElementById('formEditarCita').addEventListener('submit', (e) => {
    e.preventDefault();
    saveEditedBooking(null);
  });

  document.getElementById('btnCancelarCita').addEventListener('click', () => {
    if (!editingItem) return;
    if (!confirm(`¿Marcar ${editingItem.codigo} como Cancelada y liberar su hueco en Google Calendar?`)) return;
    saveEditedBooking('Cancelada');
  });

  document.getElementById('btnEliminarCita').addEventListener('click', async () => {
    if (!editingItem) return;
    if (!confirm(`¿Eliminar definitivamente el registro ${editingItem.codigo} de Google Sheets y su evento en Google Calendar?`)) return;
    const errBox = document.getElementById('editError');
    errBox.hidden = true;
    try {
      const out = await apiPost({ action: 'admin_delete', token: authToken, codigo: editingItem.codigo });
      if (!out.ok) throw new Error(out.error || 'No se pudo eliminar.');
      const deletedCode = editingItem.codigo;
      dialogEditar.close();
      showNotice(`Registro ${deletedCode} eliminado.`);
      await loadBookings(false);
    } catch (err) {
      if (err.message === 'AUTH_REQUIRED') return;
      errBox.textContent = err.message;
      errBox.hidden = false;
    }
  });

  // ---------- New Booking Modal ----------
  const newModo = document.getElementById('newModo');
  const newFecha = document.getElementById('newFecha');
  const newHora = document.getElementById('newHora');

  async function refreshNewSlots() {
    if (newModo.value === 'correo') return;
    const f = newFecha.value;
    if (!f) return;
    newHora.innerHTML = '<option value="">Consultando…</option>';
    try {
      const libres = await fetchSlots(f);
      populateHoraSelect(newHora, '', libres.length ? libres : ALL_SLOTS, false);
    } catch (_) {
      populateHoraSelect(newHora, '', ALL_SLOTS, false);
    }
  }

  newModo.addEventListener('change', () => {
    const esCorreo = newModo.value === 'correo';
    document.getElementById('newBloqueAgenda').hidden = esCorreo;
    if (!esCorreo) refreshNewSlots();
  });
  newFecha.addEventListener('change', refreshNewSlots);

  document.getElementById('btnNuevaCita').addEventListener('click', () => {
    document.getElementById('formNuevaCita').reset();
    document.getElementById('newError').hidden = true;
    document.getElementById('newBloqueAgenda').hidden = false;
    const d = new Date();
    if (d.getHours() >= 18) d.setDate(d.getDate() + 1);
    if (d.getDay() === 0) d.setDate(d.getDate() + 1);
    newFecha.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    populateHoraSelect(newHora, '', ALL_SLOTS, false);
    dialogNuevo.showModal();
    refreshNewSlots();
  });

  document.getElementById('formNuevaCita').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errBox = document.getElementById('newError');
    errBox.hidden = true;

    const srvSel = document.getElementById('newServicio');
    const modo = newModo.value;
    const payload = {
      action: 'admin_create',
      token: authToken,
      modo,
      servicio_id: srvSel.value,
      servicio_nombre: srvSel.options[srvSel.selectedIndex].textContent,
      equipo: document.getElementById('newEquipo').value,
      fecha: modo === 'correo' ? '' : newFecha.value,
      hora: modo === 'correo' ? '' : newHora.value,
      nombre: document.getElementById('newNombre').value.trim(),
      telefono: document.getElementById('newTelefono').value.trim(),
      email: document.getElementById('newEmail').value.trim(),
      detalles: document.getElementById('newDetalles').value.trim(),
      presupuesto: document.getElementById('newPresupuesto').value.trim(),
      notas: document.getElementById('newNotas').value.trim(),
      sendEmail: document.getElementById('newEnviarCorreo').checked
    };

    if (!payload.nombre) {
      errBox.textContent = 'Introduce el nombre del cliente.';
      errBox.hidden = false;
      return;
    }

    const btn = document.getElementById('btnCrearCita');
    btn.disabled = true;
    btn.textContent = 'Creando…';
    try {
      const out = await apiPost(payload);
      if (!out.ok) throw new Error(out.error || 'No se pudo crear la cita.');
      dialogNuevo.close();
      showNotice(`Cita creada correctamente (${out.code}).`);
      await loadBookings(false);
    } catch (err) {
      if (err.message === 'AUTH_REQUIRED') return;
      errBox.textContent = err.message;
      errBox.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Crear cita';
    }
  });

  // ---------- Settings & Credentials Modal ----------
  document.getElementById('btnAjustes').addEventListener('click', () => {
    document.getElementById('cfgDireccion').value = settings.exactAddress || '';
    document.getElementById('cfgMaps').value = settings.mapsUrl || '';
    document.getElementById('cfgNewUser').value = currentUser || 'hola@diplotech.es';
    document.getElementById('cfgCurrentPass').value = '';
    document.getElementById('cfgNewPass').value = '';
    document.getElementById('msgAjustesDir').textContent = '';
    document.getElementById('msgAjustesClave').textContent = '';
    dialogAjustes.showModal();
  });

  document.getElementById('formAjustesDir').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = document.getElementById('msgAjustesDir');
    msg.textContent = 'Guardando…';
    try {
      const out = await apiPost({
        action: 'admin_save_settings',
        token: authToken,
        exactAddress: document.getElementById('cfgDireccion').value.trim(),
        mapsUrl: document.getElementById('cfgMaps').value.trim()
      });
      if (!out.ok) throw new Error(out.error || 'Error guardando la dirección.');
      settings.exactAddress = document.getElementById('cfgDireccion').value.trim();
      settings.mapsUrl = document.getElementById('cfgMaps').value.trim();
      msg.textContent = 'Dirección guardada en Configuración!B2:B3.';
    } catch (err) {
      if (err.message !== 'AUTH_REQUIRED') msg.textContent = err.message;
    }
  });

  document.getElementById('formAjustesClave').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = document.getElementById('msgAjustesClave');
    msg.textContent = 'Actualizando…';
    try {
      const out = await apiPost({
        action: 'admin_change_credentials',
        token: authToken,
        currentPassword: document.getElementById('cfgCurrentPass').value,
        newUsername: document.getElementById('cfgNewUser').value.trim(),
        newPassword: document.getElementById('cfgNewPass').value
      });
      if (!out.ok) throw new Error(out.error || 'No se pudieron actualizar las credenciales.');
      currentUser = out.user;
      usuarioActivo.textContent = out.user;
      document.getElementById('cfgCurrentPass').value = '';
      document.getElementById('cfgNewPass').value = '';
      msg.textContent = 'Credenciales actualizadas y cifradas correctamente.';
    } catch (err) {
      if (err.message !== 'AUTH_REQUIRED') msg.textContent = err.message;
    }
  });

  // ---------- Filters / Search / Refresh ----------
  document.querySelectorAll('[data-estado-filtro]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-estado-filtro]').forEach(b => b.classList.remove('activo'));
      btn.classList.add('activo');
      activeFilter = btn.dataset.estadoFiltro;
      renderTable();
    });
  });

  buscarCitas.addEventListener('input', renderTable);
  document.getElementById('btnRefrescar').addEventListener('click', () => loadBookings(true));

  // ---------- Boot ----------
  if (authToken) {
    loadBookings(true);
  } else {
    showLoginView();
  }
})();
