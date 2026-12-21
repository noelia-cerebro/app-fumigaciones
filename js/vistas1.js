// MOBAL — navegación, inicio, agenda y tarjetas de turno
(function () {
  const M = window.M, C = M.C, esc = M.esc;
  M.acts = {}; M.chg = {}; M.vistas = {}; M.post = {};
  M.est = { fecha: C.fechaInicial(), modo: 'dia', filtros: { zona: '', localidad: '', empleado: '', estado: '' }, busqCliente: '', mapaFecha: null };
  M.est.mapaFecha = M.est.fecha;

  const NAV = [['agenda', 'Agenda'], ['agendar', 'Agendar'], ['clientes', 'Clientes'], ['mapa', 'Mapa'], ['cobros', 'Cobros'], ['recurrentes', 'Servicios recurrentes'], ['empleados', 'Empleados'], ['configuracion', 'Configuración']];
  // El administrador puede todo. El empleado solo ve la agenda y el mapa.
  M.acceso = v => M.esAdmin() || ['agenda', 'mapa'].includes(v);
  M.vista = () => { const v = location.hash.slice(1); return NAV.some(n => n[0] === v) && M.acceso(v) ? v : 'agenda'; };
  M.ir = v => { if (location.hash.slice(1) === v) M.render(); else location.hash = v; };

  M.render = () => {
    const v = M.vista(), cfg = M.db.config;
    const logo = `<img class="logo-img" src="assets/logo.jpg" alt="Logo MOBAL" onerror="this.outerHTML='<span class=&quot;logo-txt&quot;><b>MOBAL</b> FUMIGACIONES</span>'">`;
    M.$('#marca').innerHTML = logo;
    M.$('#quien').textContent = M.esAdmin() ? 'Administrador' : 'Empleado: ' + M.quien();
    const items = NAV.filter(n => M.acceso(n[0]));
    M.$('#lado').innerHTML = `<div style="padding:6px 10px 14px">${logo.replace('logo-img', 'logo-img" style="height:64px;width:64px')}<div class="mut" style="margin-top:6px">${esc(cfg.nombre)}</div></div>` +
      items.map(n => `<a class="nv ${n[0] === v ? 'act' : ''}" href="#${n[0]}">${n[1]}</a>`).join('');
    const baja = M.esAdmin() ? [['agenda', 'Agenda'], ['agendar', 'Agendar'], ['clientes', 'Clientes'], ['mapa', 'Mapa']] : [['agenda', 'Agenda'], ['mapa', 'Mapa']];
    M.$('#inf').innerHTML = baja.map(n => `<a class="nv ${n[0] === 'agendar' ? 'nv-agendar' : (n[0] === v ? 'act' : '')}" href="#${n[0]}">${n[1]}</a>`).join('') + (M.esAdmin() ? `<button class="nv mas" data-act="mas">Más</button>` : '');
    M.$('#vista').innerHTML = M.vistas[v]();
    if (M.post[v]) M.post[v]();
    window.scrollTo(0, 0);
  };
  M.acts.mas = () => M.abrir(`<h3>Más opciones</h3><div class="acciones">${NAV.filter(n => M.acceso(n[0])).map(n => `<a class="btn" href="#${n[0]}" data-act="cerrar">${n[1]}</a>`).join('')}</div>`);
  M.acts.cerrar = () => M.cerrar();

  // ---------- tarjeta de turno ----------
  M.esMensual = t => t.plan === 'Mensual' || (M.db.planes || []).some(p => p.activo && p.clienteId === t.clienteId && p.frec === 'Mensual');
  M.cardTurno = t => {
    const c = M.cliente(t.clienteId) || { nombre: '(cliente borrado)', tel: '' }, d = M.dirDe(t) || {}, adm = M.esAdmin();
    const mensual = M.esMensual(t), hecho = t.estado === 'realizado', canc = t.estado === 'cancelado';
    const nota = [c.obs && 'Cliente: ' + c.obs, t.obs && 'Turno: ' + t.obs].filter(Boolean).join(' · ');
    const zona = [d.zona || d.barrio, d.localidad].filter(Boolean).join(' · ');
    const det = [t.plaga, t.dur ? t.dur + ' min' : '', t.valor ? M.money(t.valor) : ''].filter(Boolean).join(' · ');
    return `<article class="turno t-${t.estado}${mensual ? ' mensual' : ''}">
      <div class="cabecera-dia"><span class="hora">${C.aHora(t.ini)} HS</span>${t.horaSinDefinir ? '<span class="tag demo">hora a definir</span>' : ''}${mensual ? '<span class="tag mens">MENSUAL · usar tanque</span>' : ''}${M.badge(t.estado)}${t.demo ? ' <span class="tag demo">DEMO</span>' : ''}</div>
      <div class="nom">${esc(c.nombre)}</div>
      <div>${esc(M.dirTexto(d)) || '<span class="mut">Sin dirección</span>'}</div>
      <div class="mut">${esc(zona)}${zona && det ? ' · ' : ''}${esc(det)}</div>
      ${nota ? `<div class="nota">${esc(nota)}</div>` : ''}
      <div class="acciones">
        ${!hecho && !canc ? `<button class="btn p" data-act="cobrado" data-id="${t.id}">Cobrado</button><button class="btn r" data-act="cancelar" data-id="${t.id}">Cancelar</button>` : ''}
        ${hecho ? `<span class="tag">Cobrado ${M.money(C.cobrado(t.id, M.db.cobros))}</span>` : ''}
        <a class="btn s" target="_blank" rel="noopener" href="${esc(M.mapsUrl(d))}">Cómo llegar</a>
        ${c.tel ? `<a class="btn s" href="tel:${esc(c.tel)}">Llamar</a>` : ''}
        ${adm ? `<button class="btn s" data-act="masTurno" data-id="${t.id}">Más</button>` : ''}
      </div></article>`;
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

  // ---------- AGENDA ----------
  M.vistas.agenda = () => {
    const e = M.est, f = e.fecha, fl = e.filtros, adm = M.esAdmin();
    if (e.lista === 'cancelados' && !adm) e.lista = 'faltan';
    const dirs = M.db.clientes.flatMap(c => c.dirs);
    const delDia = M.turnosDe(f), nF = M.filtrar(delDia.filter(t => C.ocupa(t) && t.estado !== 'realizado'), true).length, nH = M.filtrar(delDia.filter(t => t.estado === 'realizado'), true).length, nC = M.filtrar(delDia.filter(t => t.estado === 'cancelado'), true).length;
    const pest = [['faltan', 'Por hacer', nF], ['hechos', 'Realizados', nH]].concat(adm ? [['cancelados', 'Cancelados', nC]] : []);
    const barra = `<div class="cabecera-dia"><div class="acciones"><button class="btn s" data-act="agMover" data-n="-1">‹</button><input type="date" id="ag-fecha" value="${f}" style="width:auto" aria-label="Fecha"><button class="btn s" data-act="agMover" data-n="1">›</button><button class="btn s" data-act="agHoy">Hoy</button></div>
      <div class="acciones">${[['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes']].map(m => `<button class="btn s ${e.modo === m[0] ? 'p' : ''}" data-act="agModo" data-m="${m[0]}">${m[1]}</button>`).join('')}</div></div>
      <div class="tabs">${pest.map(x => `<button class="${e.lista === x[0] ? 'act' : ''}" data-act="agLista" data-l="${x[0]}">${x[1]}${e.modo === 'dia' ? ` (${x[2]})` : ''}</button>`).join('')}</div>
      <div class="rejilla" style="margin:10px 0"><select data-chg="filtro" data-k="zona">${opciones(dirs.map(d => d.zona), fl.zona, 'Todas las zonas')}</select>
      ${adm ? `<select data-chg="filtro" data-k="empleado"><option value="">Todos los empleados</option>${M.db.empleados.map(x => `<option value="${x.id}" ${fl.empleado === x.id ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select>` : ''}</div>`;
    let cuerpo = '';
    if (e.modo === 'dia') {
      const l = M.filtrar(delDia);
      cuerpo = `<div class="fecha-grande" style="color:var(--verde)">${M.fechaLarga(f)}</div>` + (l.map(t => M.cardTurno(t)).join('') || `<div class="tarjeta mut">${e.lista === 'faltan' ? 'No hay servicios por hacer en esta fecha.' : e.lista === 'hechos' ? 'Todavía no hay servicios realizados en esta fecha.' : 'No hay servicios cancelados en esta fecha.'}</div>`);
    } else if (e.modo === 'semana') {
      const lun = C.sumarDias(f, -((C.diaSemana(f) + 6) % 7));
      cuerpo = '<div class="semana">' + [0, 1, 2, 3, 4, 5, 6].map(i => { const d = C.sumarDias(lun, i), l = M.filtrar(M.turnosDe(d)); return `<div><button class="btn s" data-act="agDia" data-f="${d}">${M.fechaCorta(d)} (${l.length})</button>${l.map(t => { const c = M.cliente(t.clienteId); return `<div class="mini${M.esMensual(t) ? ' mensual' : ''}" style="border-color:var(--${t.estado})">${C.aHora(t.ini)} ${esc(c ? c.nombre : '')}</div>`; }).join('')}</div>`; }).join('') + '</div>';
    } else {
      const [A, Mm] = f.split('-').map(Number), ult = new Date(Date.UTC(A, Mm, 0)).getUTCDate(), pri = C.diaSemana(`${A}-${String(Mm).padStart(2, '0')}-01`);
      let h = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => `<div class="cab">${x}</div>`).join('') + '<div></div>'.repeat((pri + 6) % 7);
      for (let d = 1; d <= ult; d++) { const ff = `${A}-${String(Mm).padStart(2, '0')}-${String(d).padStart(2, '0')}`, n = M.filtrar(M.turnosDe(ff)).length; h += `<button data-act="agDia" data-f="${ff}" ${ff === f ? 'style="border-color:var(--verde)"' : ''}>${d}${n ? `<b>${n}</b>` : ''}</button>`; }
      cuerpo = `<div class="fecha-grande">${new Date(Date.UTC(A, Mm - 1, 15)).toLocaleDateString('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</div><div class="mes">${h}</div>`;
    }
    return `<h2>Agenda</h2>${barra}${cuerpo}`;
  };
  M.post.agenda = () => { const i = M.$('#ag-fecha'); if (i) i.onchange = () => { if (i.value) { M.est.fecha = i.value; M.render(); } }; };
  M.acts.agLista = b => { M.est.lista = b.l; M.render(); };
  M.acts.agMover = b => { const e = M.est; const n = +b.n; e.fecha = e.modo === 'dia' ? C.sumarDias(e.fecha, n) : e.modo === 'semana' ? C.sumarDias(e.fecha, 7 * n) : C.sumarDias(e.fecha.slice(0, 8) + '01', n > 0 ? 32 : -1).slice(0, 8) + '01'; M.render(); };
  M.acts.agHoy = () => { M.est.fecha = M.hoy(); M.render(); };
  M.acts.agModo = b => { M.est.modo = b.m; M.render(); };
  M.acts.agDia = b => { M.est.fecha = b.f; M.est.modo = 'dia'; M.ir('agenda'); };
  M.chg.filtro = s => { M.est.filtros[s.dataset.k] = s.value; M.render(); };
})();
