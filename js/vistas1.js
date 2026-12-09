// MOBAL — navegación, inicio, agenda y tarjetas de turno
(function () {
  const M = window.M, C = M.C, esc = M.esc;
  M.acts = {}; M.chg = {}; M.vistas = {}; M.post = {};
  M.est = { fecha: C.fechaInicial(), modo: 'dia', filtros: { zona: '', localidad: '', empleado: '', estado: '' }, busqCliente: '', mapaFecha: null };
  M.est.mapaFecha = M.est.fecha;

  const NAV = [['inicio', 'Inicio'], ['agenda', 'Agenda'], ['agendar', 'Agendar cliente'], ['clientes', 'Clientes'], ['mapa', 'Mapa y recorridos'], ['cobros', 'Control de cobros'], ['empleados', 'Empleados'], ['recurrentes', 'Servicios recurrentes'], ['configuracion', 'Configuración']];
  M.acceso = v => ({ cobros: M.puede('finanzas'), configuracion: M.esAdmin(), empleados: M.esAdmin(), recurrentes: M.puede('agendar') || M.esAdmin(), agendar: M.puede('agendar') || M.esAdmin() }[v] ?? true);
  M.vista = () => { const v = location.hash.slice(1); return NAV.some(n => n[0] === v) && M.acceso(v) ? v : 'inicio'; };
  M.ir = v => { if (location.hash.slice(1) === v) M.render(); else location.hash = v; };

  M.render = () => {
    const v = M.vista(), cfg = M.db.config;
    const logo = `<img class="logo-img" src="assets/logo.jpg" alt="Logo MOBAL" onerror="this.outerHTML='<span class=&quot;logo-txt&quot;><b>MOBAL</b> FUMIGACIONES</span>'">`;
    M.$('#marca').innerHTML = logo;
    M.$('#quien').textContent = M.esAdmin() ? 'Administrador' : 'Empleado: ' + M.quien();
    const items = NAV.filter(n => M.acceso(n[0]));
    M.$('#lado').innerHTML = `<div style="padding:6px 10px 14px">${logo.replace('logo-img', 'logo-img" style="height:64px;width:64px')}<div class="mut" style="margin-top:6px">${esc(cfg.nombre)}</div></div>` +
      items.map(n => `<a class="nv ${n[0] === v ? 'act' : ''}" href="#${n[0]}">${n[1]}</a>`).join('');
    const baja = [['inicio', 'Inicio'], ['agenda', 'Agenda']].concat(M.acceso('agendar') ? [['agendar', 'Agendar']] : []).concat([['clientes', 'Clientes']]);
    M.$('#inf').innerHTML = baja.map(n => `<a class="nv ${n[0] === 'agendar' ? 'nv-agendar' : (n[0] === v ? 'act' : '')}" href="#${n[0]}">${n[1]}</a>`).join('') + `<button class="nv mas" data-act="mas">Más</button>`;
    M.$('#vista').innerHTML = M.vistas[v]();
    if (M.post[v]) M.post[v]();
    window.scrollTo(0, 0);
  };
  M.acts.mas = () => M.abrir(`<h3>Más opciones</h3><div class="acciones">${NAV.filter(n => M.acceso(n[0])).map(n => `<a class="btn" href="#${n[0]}" data-act="cerrar">${n[1]}</a>`).join('')}</div>`);
  M.acts.cerrar = () => M.cerrar();

  // ---------- tarjeta de turno ----------
  M.cardTurno = (t, opts = {}) => {
    const c = M.cliente(t.clienteId) || { nombre: '(cliente borrado)', tel: '' }, d = M.dirDe(t) || {};
    const demo = t.demo ? ' <span class="tag demo">DEMO</span>' : '';
    const emp = M.db.empleados.find(e => e.id === t.empleadoId);
    const nota = [c.obs && 'Cliente: ' + c.obs, t.obs && 'Turno: ' + t.obs].filter(Boolean).join(' · ');
    const aviso = !M.tieneCoords(d) ? '<div class="aviso">Dirección sin localizar: la recomendación geográfica es aproximada.</div>' : d.verif === 'aproximada' ? '<div class="aviso">Ubicación aproximada (no se encontró la altura exacta).</div>' : '';
    const fin = t.finalizado ? `<dt>Finalizado</dt><dd>${new Date(t.finalizado).toLocaleString('es-AR', { timeZone: C.TZ })}</dd>` : '';
    const saldo = M.puede('finanzas') ? `<dt>Cobro</dt><dd>${M.money(C.cobrado(t.id, M.db.cobros))} cobrado · saldo ${M.money(M.saldo(t))}</dd>` : '';
    return `<article class="turno t-${t.estado}">
      <div class="cabecera-dia"><span class="hora">${C.aHora(t.ini)} HS</span>${t.horaSinDefinir ? '<span class="tag demo">hora a definir</span>' : ''}${M.badge(t.estado)}${demo}</div>
      <dl><dt>Cliente</dt><dd>${esc(c.nombre)}</dd>
      <dt>Tipo</dt><dd>${esc(c.tipo || 'Particular')} - ${esc(t.inmueble || '')}</dd>
      <dt>Teléfono</dt><dd>${esc(c.tel)}</dd>
      <dt>Dirección</dt><dd>${esc(M.dirTexto(d))}</dd>
      <dt>Zona</dt><dd>${esc(d.zona || d.barrio || '-')}${d.localidad ? ' · ' + esc(d.localidad) : ''}</dd>
      <dt>Plaga</dt><dd>${esc(t.plaga || '-')}</dd><dt>Servicio</dt><dd>${esc(t.servicio || '-')} · ${t.dur} min</dd>
      ${M.puede('finanzas') ? `<dt>Valor</dt><dd>${M.money(t.valor)}</dd>` : ''}${saldo}${emp ? `<dt>Empleado</dt><dd>${esc(emp.nombre)}</dd>` : ''}
      ${nota ? `<dt>Notas</dt><dd>${esc(nota)}</dd>` : ''}${fin}</dl>${aviso}
      <div class="acciones">
        <button class="btn s" data-act="ficha" data-id="${t.clienteId}">Abrir ficha</button>
        <a class="btn s" href="tel:${esc(c.tel)}">Llamar</a>
        <button class="btn s" data-act="wa" data-id="${t.id}">WhatsApp</button>
        <a class="btn s" target="_blank" rel="noopener" href="${esc(M.mapsUrl(d))}">Cómo llegar</a>
        ${M.puede('agendar') || M.esAdmin() ? `<button class="btn s" data-act="editar" data-id="${t.id}">Editar</button>` : ''}
        <select class="btn s" data-chg="estado" data-id="${t.id}" aria-label="Cambiar estado">${Object.entries(M.ESTADOS).map(([k, v]) => `<option value="${k}" ${k === t.estado ? 'selected' : ''}>${v}</option>`).join('')}</select>
        ${M.puede('finanzas') ? `<button class="btn s" data-act="cobro" data-id="${t.id}">Registrar cobro</button>` : ''}
        ${t.estado !== 'cancelado' && t.estado !== 'realizado' ? `<button class="btn s" data-act="repro" data-id="${t.id}">Reprogramar</button><button class="btn s r" data-act="cancelar" data-id="${t.id}">Cancelar</button>` : ''}
      </div></article>`;
  };

  // ---------- filtros de agenda ----------
  M.filtrar = lista => {
    const f = M.est.filtros;
    return lista.filter(t => {
      const d = M.dirDe(t) || {};
      if (M.sesion.verComo && t.empleadoId !== M.sesion.verComo) return false;
      return (!f.zona || d.zona === f.zona) && (!f.localidad || d.localidad === f.localidad) && (!f.empleado || t.empleadoId === f.empleado) && (!f.estado || t.estado === f.estado);
    });
  };
  const opciones = (arr, sel, vacio) => `<option value="">${vacio}</option>` + [...new Set(arr.filter(Boolean))].sort().map(x => `<option ${x === sel ? 'selected' : ''}>${esc(x)}</option>`).join('');

  // ---------- INICIO ----------
  M.vistas.inicio = () => {
    const f = M.est.fecha, hoy = M.hoy(), todos = M.filtrar(M.turnosDe(f));
    const n = e => todos.filter(t => t.estado === e).length;
    const ahora = C.ahoraAR();
    const futuros = M.filtrar(M.db.turnos.filter(t => C.ocupa(t) && t.estado !== 'realizado' && (t.fecha > ahora.fecha || (t.fecha === ahora.fecha && t.ini >= ahora.min)))).sort((a, b) => (a.fecha + String(a.ini).padStart(4, '0')).localeCompare(b.fecha + String(b.ini).padStart(4, '0')));
    const prox = futuros[0];
    const cobrosHoy = M.db.cobros.filter(c => !c.anulado && c.fecha === hoy).reduce((s, c) => s + c.monto, 0);
    const pend = M.db.turnos.filter(t => t.estado === 'realizado').reduce((s, t) => s + Math.max(0, M.saldo(t)), 0);
    const alertas = [];
    const man = C.sumarDias(hoy, 1);
    const sinConf = M.db.turnos.filter(t => t.estado === 'pendiente' && (t.fecha === hoy || t.fecha === man)).length;
    if (sinConf) alertas.push(`${sinConf} servicio(s) de hoy o mañana sin confirmar.`);
    if (M.db.turnos.some(t => t.estado === 'reprogramar' && !t.reprogramadoA)) alertas.push('Hay servicios marcados para reprogramar.');
    const sinLoc = M.db.turnos.filter(t => C.ocupa(t) && t.fecha >= hoy && !(M.tieneCoords(M.dirDe(t)) && M.dirDe(t).verif === 'verificada')).length;
    if (sinLoc) alertas.push(`${sinLoc} turno(s) con dirección sin verificar.`);
    if (M.puede('finanzas') && pend > 0) alertas.push(`Cobros pendientes: ${M.money(pend)}.`);
    const nota = f === hoy ? 'Mostrando los servicios de hoy.' : f === C.sumarDias(hoy, 1) && ahora.min >= 720 ? 'Son más de las 12:00: se muestran los servicios de mañana.' : '';
    return `<div class="cabecera-dia"><div><div class="mut">Resumen</div><div class="fecha-grande">${M.fechaLarga(f)}</div><div class="mut">${nota}</div></div>
      <div class="fila" style="max-width:260px"><input type="date" id="ini-fecha" value="${f}" aria-label="Cambiar fecha"></div></div>
      <div class="tiles" style="margin-top:12px">
        <div class="tile"><b>${todos.length}</b><span>Servicios del día</span></div>
        <div class="tile"><b>${n('pendiente')}</b><span>Pendientes</span></div>
        <div class="tile"><b>${n('confirmado') + n('en_camino')}</b><span>Confirmados</span></div>
        <div class="tile"><b>${n('realizado')}</b><span>Realizados</span></div>
        <div class="tile"><b>${n('cancelado')}</b><span>Cancelados</span></div>
        ${M.puede('finanzas') ? `<div class="tile"><b>${M.money(cobrosHoy)}</b><span>Recaudación registrada hoy</span></div><div class="tile"><b>${M.money(pend)}</b><span>Cobros pendientes</span></div>` : ''}
      </div>
      <div class="sec">Próximo servicio</div>
      ${prox ? M.cardTurno(prox) : '<div class="tarjeta mut">No hay servicios próximos cargados.</div>'}
      ${alertas.length ? `<div class="sec">Alertas</div>${alertas.map(a => `<div class="aviso">${esc(a)}</div>`).join('')}` : ''}
      <div class="sec">Accesos rápidos</div>
      <div class="acciones">${M.acceso('agendar') ? '<a class="btn p" href="#agendar">Agendar cliente</a>' : ''}<a class="btn" href="#agenda">Agenda</a><a class="btn" href="#clientes">Clientes</a><a class="btn" href="#mapa">Mapa y recorridos</a></div>
      <div class="sec">Próximos turnos del día</div>${todos.filter(t => C.ocupa(t)).map(t => M.cardTurno(t)).join('') || '<div class="tarjeta mut">No hay servicios para esta fecha.</div>'}`;
  };
  M.post.inicio = () => { const i = M.$('#ini-fecha'); if (i) i.onchange = () => { if (i.value) { M.est.fecha = i.value; M.render(); } }; };

  // ---------- AGENDA ----------
  M.vistas.agenda = () => {
    const e = M.est, f = e.fecha, fl = e.filtros;
    const dirs = M.db.clientes.flatMap(c => c.dirs);
    const barra = `<div class="cabecera-dia"><div class="acciones"><button class="btn s" data-act="agMover" data-n="-1">‹</button><input type="date" id="ag-fecha" value="${f}" style="width:auto" aria-label="Fecha"><button class="btn s" data-act="agMover" data-n="1">›</button><button class="btn s" data-act="agHoy">Hoy</button></div>
      <div class="acciones">${[['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes']].map(m => `<button class="btn s ${e.modo === m[0] ? 'p' : ''}" data-act="agModo" data-m="${m[0]}">${m[1]}</button>`).join('')}</div></div>
      <div class="rejilla" style="margin:10px 0"><select data-chg="filtro" data-k="zona">${opciones(dirs.map(d => d.zona), fl.zona, 'Todas las zonas')}</select>
      <select data-chg="filtro" data-k="localidad">${opciones(dirs.map(d => d.localidad), fl.localidad, 'Todas las localidades')}</select>
      ${M.esAdmin() ? `<select data-chg="filtro" data-k="empleado"><option value="">Todos los empleados</option>${M.db.empleados.map(x => `<option value="${x.id}" ${fl.empleado === x.id ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select>` : ''}
      <select data-chg="filtro" data-k="estado"><option value="">Todos los estados</option>${Object.entries(M.ESTADOS).map(([k, v]) => `<option value="${k}" ${fl.estado === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>`;
    let cuerpo = '';
    if (e.modo === 'dia') {
      const l = M.filtrar(M.turnosDe(f));
      cuerpo = `<div class="fecha-grande">${esc(M.db.config.nombre)}</div><div class="fecha-grande" style="color:var(--verde)">${M.fechaLarga(f)}</div><div class="mut">${l.filter(t => C.ocupa(t)).length} servicio(s) en agenda · ${l.length} en total</div>` + (l.map(t => M.cardTurno(t)).join('') || '<div class="tarjeta mut">No hay servicios para esta fecha.</div>');
    } else if (e.modo === 'semana') {
      const lun = C.sumarDias(f, -((C.diaSemana(f) + 6) % 7));
      cuerpo = '<div class="semana">' + [0, 1, 2, 3, 4, 5, 6].map(i => { const d = C.sumarDias(lun, i), l = M.filtrar(M.turnosDe(d)); return `<div><button class="btn s" data-act="agDia" data-f="${d}">${M.fechaCorta(d)} (${l.filter(t => C.ocupa(t)).length})</button>${l.map(t => { const c = M.cliente(t.clienteId); return `<div class="mini" style="border-color:var(--${t.estado})">${C.aHora(t.ini)} ${esc(c ? c.nombre : '')}</div>`; }).join('')}</div>`; }).join('') + '</div>';
    } else {
      const [A, Mm] = f.split('-').map(Number), ult = new Date(Date.UTC(A, Mm, 0)).getUTCDate(), pri = C.diaSemana(`${A}-${String(Mm).padStart(2, '0')}-01`);
      let h = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => `<div class="cab">${x}</div>`).join('') + '<div></div>'.repeat((pri + 6) % 7);
      for (let d = 1; d <= ult; d++) { const ff = `${A}-${String(Mm).padStart(2, '0')}-${String(d).padStart(2, '0')}`, n = M.filtrar(M.turnosDe(ff)).filter(t => C.ocupa(t)).length; h += `<button data-act="agDia" data-f="${ff}" ${ff === f ? 'style="border-color:var(--verde)"' : ''}>${d}${n ? `<b>${n}</b>` : ''}</button>`; }
      cuerpo = `<div class="fecha-grande">${new Date(Date.UTC(A, Mm - 1, 15)).toLocaleDateString('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</div><div class="mes">${h}</div>`;
    }
    return `<h2>Agenda</h2>${barra}${cuerpo}`;
  };
  M.post.agenda = () => { const i = M.$('#ag-fecha'); if (i) i.onchange = () => { if (i.value) { M.est.fecha = i.value; M.render(); } }; };
  M.acts.agMover = b => { const e = M.est; const n = +b.n; e.fecha = e.modo === 'dia' ? C.sumarDias(e.fecha, n) : e.modo === 'semana' ? C.sumarDias(e.fecha, 7 * n) : C.sumarDias(e.fecha.slice(0, 8) + '01', n > 0 ? 32 : -1).slice(0, 8) + '01'; M.render(); };
  M.acts.agHoy = () => { M.est.fecha = M.hoy(); M.render(); };
  M.acts.agModo = b => { M.est.modo = b.m; M.render(); };
  M.acts.agDia = b => { M.est.fecha = b.f; M.est.modo = 'dia'; M.ir('agenda'); };
  M.chg.filtro = s => { M.est.filtros[s.dataset.k] = s.value; M.render(); };
})();
