// MOBAL — navegación, inicio, agenda y tarjetas de turno
(function () {
  const M = window.M, C = M.C, esc = M.esc;
  M.acts = {}; M.chg = {}; M.vistas = {}; M.post = {};
  M.est = { fecha: C.fechaInicial(), modo: 'dia', filtros: { zona: '', localidad: '', empleado: '', estado: '' }, busqCliente: '', mapaFecha: null };
  M.est.mapaFecha = M.est.fecha;

  const NAV = [['buscar', 'Buscar turno'], ['agenda', 'Agenda'], ['lista', 'Lista del mes'], ['clientes', 'Clientes'], ['mapa', 'Mapa'], ['cancelados', 'Cancelados'], ['cobros', 'Cobros'], ['recurrentes', 'Servicios recurrentes'], ['empleados', 'Empleados'], ['agendar', 'Formulario completo'], ['configuracion', 'Configuración']];
  // El administrador puede todo. El empleado solo ve la agenda y el mapa.
  M.acceso = v => M.esAdmin() || ['agenda', 'mapa'].includes(v);
  M.vista = () => { const v = location.hash.slice(1); return NAV.some(n => n[0] === v) && M.acceso(v) ? v : (M.esAdmin() ? 'buscar' : 'agenda'); };
  M.ir = v => { if (location.hash.slice(1) === v) M.render(); else location.hash = v; };

  M.render = () => {
    const v = M.vista(), cfg = M.db.config;
    const logo = `<img class="logo-img" src="assets/logo.jpg" alt="Logo MOBAL" onerror="this.outerHTML='<span class=&quot;logo-txt&quot;><b>MOBAL</b> FUMIGACIONES</span>'">`;
    M.$('#marca').innerHTML = logo;
    M.$('#quien').textContent = M.esAdmin() ? 'Administrador' : 'Empleado: ' + M.quien();
    const items = NAV.filter(n => M.acceso(n[0]));
    M.$('#lado').innerHTML = `<div style="padding:6px 10px 14px">${logo.replace('logo-img', 'logo-img" style="height:64px;width:64px')}<div class="mut" style="margin-top:6px">${esc(cfg.nombre)}</div></div>` +
      items.map(n => `<a class="nv ${n[0] === v ? 'act' : ''}" href="#${n[0]}">${n[1]}</a>`).join('');
    const baja = M.esAdmin() ? [['buscar', 'Buscar'], ['agenda', 'Agenda']] : [['agenda', 'Agenda'], ['mapa', 'Mapa']];
    M.$('#inf').innerHTML = baja.map(n => `<a class="nv ${n[0] === v ? 'act' : ''}" href="#${n[0]}">${n[1]}</a>`).join('') + (M.esAdmin() ? `<button class="nv mas" data-act="mas">Más</button>` : '');
    M.$('#vista').innerHTML = M.vistas[v]();
    if (M.post[v]) M.post[v]();
    window.scrollTo(0, 0);
  };
  M.acts.mas = () => M.abrir(`<h3>Más opciones</h3><div class="acciones">${NAV.filter(n => M.acceso(n[0])).map(n => `<a class="btn" href="#${n[0]}" data-act="cerrar">${n[1]}</a>`).join('')}</div>
    <div class="sec">App para llegar</div><div class="acciones"><button class="btn ${M.navApp() === 'google' ? 'p' : ''}" data-act="navElegir" data-v="google">Google Maps</button><button class="btn ${M.navApp() === 'waze' ? 'p' : ''}" data-act="navElegir" data-v="waze">Waze</button></div><div class="mut">Es la que se abre al tocar “Cómo llegar”. Se guarda en este celu.</div>
    <div class="sec">Actualizar la app</div><div class="acciones"><button class="btn" data-act="actualizarApp">Buscar versión nueva</button></div><div class="mut">Versión de este celu: ${M.VERSION}. Los datos no se tocan.</div>
    <div class="sec">Copia de mis datos</div><div class="acciones"><button class="btn p" data-act="enviarCopia">Enviar copia por WhatsApp</button></div><div class="mut">Sirve para pasarle todo lo que cargaste a otra persona. Mandalo solo por un chat privado.</div>`);
  M.acts.navElegir = b => { try { localStorage.setItem('mobal-nav', b.v); } catch (e) { } M.cerrar(); M.render(); M.toast('Listo: “Cómo llegar” abre ' + M.navNombre() + '.'); };
  M.acts.cerrar = () => M.cerrar();

  // ---------- tarjeta de turno ----------
  M.esMensual = t => t.plan === 'Mensual' || (M.db.planes || []).some(p => p.activo && p.clienteId === t.clienteId && p.frec === 'Mensual');
  M.cardTurno = t => {
    const c = M.cliente(t.clienteId) || { nombre: '(cliente borrado)', tel: '' }, d = M.dirDe(t) || {}, adm = M.esAdmin();
    const mensual = M.esMensual(t), hecho = t.estado === 'realizado', canc = t.estado === 'cancelado';
    const nota = [c.obs && 'Cliente: ' + c.obs, t.obs && 'Turno: ' + t.obs, t.notaServicio && 'Servicio realizado: ' + t.notaServicio].filter(Boolean).join(' · ');
    const zona = [d.zona || d.barrio].filter(Boolean).join(' · ');
    const det = [t.plaga, t.dur ? t.dur + ' min' : '', t.valor ? M.money(t.valor) : ''].filter(Boolean).join(' · ');
    return `<article class="turno t-${t.estado}${mensual ? ' mensual' : ''}">
      <div class="cabecera-dia"><span class="hora">${C.aHora(t.ini)} HS</span>${t.horaSinDefinir ? '<span class="tag demo">hora a definir</span>' : ''}${mensual ? '<span class="tag mens">MENSUAL · usar tanque</span>' : ''}${M.badge(t.estado)}${t.demo ? ' <span class="tag demo">DEMO</span>' : ''}</div>
      <div class="nom">${esc(c.nombre)}</div>
      <div>${esc(M.dirTexto(d)) ? esc(M.dirTexto(d)) + (d.localidad ? ', ' + esc(d.localidad) : '') : '<span class="mut">Sin dirección</span>'}</div>
      <div class="mut">${esc(zona)}${zona && det ? ' · ' : ''}${esc(det)}</div>
      ${nota ? `<div class="nota">${esc(nota)}</div>` : ''}
      <div class="acciones">
        ${!hecho && !canc ? `<button class="btn p" data-act="cobrado" data-id="${t.id}">Cobrado</button><button class="btn r" data-act="cancelar" data-id="${t.id}">Cancelar</button>` : ''}
        ${hecho ? `<span class="tag">Cobrado ${M.money(C.cobrado(t.id, M.db.cobros))}</span>` : ''}
        ${hecho && adm ? `<button class="btn s" data-act="deshacer" data-id="${t.id}">Deshacer</button>` : ''}
        ${M.dirGpsFalta(d).length ? `<button class="btn s r" data-act="gpsAviso" data-id="${t.id}">⚠ Cómo llegar</button>` : `<a class="btn s" target="_blank" rel="noopener" href="${esc(M.navUrl(d))}">Cómo llegar</a>`}
        ${c.tel ? `<a class="btn s" href="tel:${esc(c.tel)}">Llamar</a>` : ''}
        ${adm ? `<button class="btn s" data-act="masTurno" data-id="${t.id}">Más</button>` : ''}
      </div></article>`;
  };
  // Aviso cuando la dirección está incompleta: el GPS podría llevar a otro lugar.
  M.acts.gpsAviso = b => {
    const t = M.db.turnos.find(x => x.id === b.id), d = (t && M.dirDe(t)) || {}, f = M.dirGpsFalta(d);
    M.abrir(`<h3>⚠ Dirección incompleta</h3><p>A esta dirección le falta <b>${f.join(', ')}</b>. Si abrís el GPS así, <b>puede llevarte a otro lugar</b>.</p>
      <div class="aviso">Dirección cargada: <b>${esc(M.dirBusqueda(d) || '(vacía)')}</b></div>
      <p class="mut">${M.esAdmin() ? 'Corregila en Más → Ver ficha → Editar y buscar dirección.' : 'Avisale al administrador para que la corrija.'}</p>
      <div class="acciones"><a class="btn" target="_blank" rel="noopener" href="${esc(M.navUrl(d))}">Abrir igual en ${M.navNombre()}</a><button class="btn p" data-act="cerrar">Volver</button></div>`);
  };
  M.acts.masTurno = b => {
    const t = M.db.turnos.find(x => x.id === b.id), c = M.cliente(t.clienteId) || {};
    M.abrir(`<h3>${esc(c.nombre || '')} · ${C.aHora(t.ini)}</h3><div class="acciones">
      <button class="btn" data-act="ficha" data-id="${t.clienteId}">Ver ficha</button>
      <button class="btn" data-act="editar" data-id="${t.id}">Editar turno</button>
      ${!['realizado', 'cancelado'].includes(t.estado) ? `<button class="btn" data-act="repro" data-id="${t.id}">Reprogramar</button>` : ''}
      <button class="btn" data-act="wa" data-id="${t.id}">WhatsApp</button>
      <button class="btn" data-act="cobro" data-id="${t.id}">Registrar cobro a mano</button></div>
      <label style="margin-top:12px">Cambiar estado<select data-chg="estado" data-id="${t.id}">${Object.entries(M.ESTADOS).map(([k, v]) => `<option value="${k}" ${k === t.estado ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <div class="fila" style="margin-top:12px"><button class="btn fijo" data-act="cerrar">Cerrar</button></div>`);
  };

  // ---------- filtros de agenda ----------
  // Pestañas: "Por hacer" (lo que falta), "Realizados" y "Cancelados" (solo admin). Los cancelados no se borran: solo salen de la lista del día.
  M.est.lista = 'faltan';
  const enLista = t => M.est.lista === 'hechos' ? t.estado === 'realizado' : M.est.lista === 'cancelados' ? t.estado === 'cancelado' : C.ocupa(t) && t.estado !== 'realizado';
  M.filtrar = (lista, sinPestana) => {
    const f = M.est.filtros;
    return lista.filter(t => {
      const d = M.dirDe(t) || {};
      if (M.sesion.verComo && t.empleadoId !== M.sesion.verComo) return false;
      return (!f.zona || d.zona === f.zona) && (!f.empleado || t.empleadoId === f.empleado) && (sinPestana || enLista(t));
    });
  };
  const opciones = (arr, sel, vacio) => `<option value="">${vacio}</option>` + [...new Set(arr.filter(Boolean))].sort().map(x => `<option ${x === sel ? 'selected' : ''}>${esc(x)}</option>`).join('');

  // ---------- AGENDA (lista de servicios del día) ----------
  M.vistas.agenda = () => {
    const e = M.est, f = e.fecha, adm = M.esAdmin();
    if (e.lista === 'cancelados') e.lista = 'faltan';
    const delDia = M.turnosDe(f), nF = M.filtrar(delDia.filter(t => C.ocupa(t) && t.estado !== 'realizado'), true).length, nH = M.filtrar(delDia.filter(t => t.estado === 'realizado'), true).length;
    const l = M.filtrar(delDia);
    return `<h2>Agenda</h2>
      <div class="acciones" style="justify-content:center"><button class="btn s" data-act="agMover" data-n="-1">‹</button><input type="date" id="ag-fecha" value="${f}" style="width:auto" aria-label="Fecha"><button class="btn s" data-act="agMover" data-n="1">›</button><button class="btn s" data-act="agHoy">Hoy</button></div>
      <div class="fecha-grande" style="color:var(--verde);text-align:center;margin-top:8px">${M.fechaLarga(f)}</div>
      ${M.panelRecorrido(f)}
      <div class="tabs">${[['faltan', 'Por hacer', nF], ['hechos', 'Realizados', nH]].map(x => `<button class="${e.lista === x[0] ? 'act' : ''}" data-act="agLista" data-l="${x[0]}">${x[1]} (${x[2]})</button>`).join('')}</div>`
      + (l.map(t => M.cardTurno(t)).join('') || `<div class="tarjeta mut">${e.lista === 'faltan' ? 'No hay servicios por hacer en esta fecha.' : 'Todavía no hay servicios realizados en esta fecha.'}</div>`);
  };
  M.post.agenda = () => { const i = M.$('#ag-fecha'); if (i) i.onchange = () => { if (i.value) { M.est.fecha = i.value; M.render(); } }; };
  M.acts.agLista = b => { M.est.lista = b.l; M.render(); };
  M.acts.agMover = b => { const e = M.est; const n = +b.n; e.fecha = e.modo === 'dia' ? C.sumarDias(e.fecha, n) : e.modo === 'semana' ? C.sumarDias(e.fecha, 7 * n) : C.sumarDias(e.fecha.slice(0, 8) + '01', n > 0 ? 32 : -1).slice(0, 8) + '01'; M.render(); };
  M.acts.agHoy = () => { M.est.fecha = M.hoy(); M.render(); };
  M.acts.agModo = b => { M.est.modo = b.m; M.render(); };
  M.acts.agDia = b => { M.est.fecha = b.f; M.est.modo = 'dia'; M.ir('agenda'); };
  M.chg.filtro = s => { M.est.filtros[s.dataset.k] = s.value; M.render(); };
})();
