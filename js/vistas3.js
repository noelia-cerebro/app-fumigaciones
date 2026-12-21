// MOBAL — clientes, mapa y recorridos, cobros, empleados, recurrentes, configuración
(function () {
  const M = window.M, C = M.C, esc = M.esc;
  const turno = id => M.db.turnos.find(t => t.id === id);
  const sorted = l => [...l].sort((a, b) => (b.fecha + String(b.ini).padStart(4, '0')).localeCompare(a.fecha + String(a.ini).padStart(4, '0')));

  // ================= CLIENTES =================
  const listaClientes = () => {
    const q = (M.est.busqCliente || '').toLowerCase().trim();
    const l = M.db.clientes.filter(c => !q || [c.nombre, c.tel, c.tel2, c.empresa, ...(c.notas || []).map(n => n.texto), ...c.dirs.flatMap(d => [M.dirTexto(d), d.barrio, d.zona, d.localidad])].join(' ').toLowerCase().includes(q));
    return l.map(c => `<div class="tarjeta"><div class="cabecera-dia"><b>${esc(c.nombre)}</b> ${c.demo ? '<span class="tag demo">DEMO</span>' : ''}<span class="mut">${esc(c.tipo || '')}</span></div>
      <div class="mut">${esc(c.tel)} · ${c.dirs.map(d => esc(M.dirTexto(d))).join(' | ') || 'sin dirección'}</div>
      <div class="acciones"><button class="btn s" data-act="ficha" data-id="${c.id}">Abrir ficha</button><button class="btn s p" data-act="nuevoServicio" data-id="${c.id}">Agendar servicio</button></div></div>`).join('') || '<div class="tarjeta mut">No hay clientes que coincidan.</div>';
  };
  M.vistas.clientes = () => `<h2>Clientes</h2><div class="fila"><input id="q-cli" type="search" placeholder="Buscar por nombre, teléfono, dirección, empresa, barrio, zona o localidad" value="${esc(M.est.busqCliente)}"><button class="btn fijo" data-act="nuevoCliente">Nuevo cliente</button></div><div id="lista-cli">${listaClientes()}</div>`;
  M.post.clientes = () => { M.$('#q-cli').oninput = e => { M.est.busqCliente = e.target.value; M.$('#lista-cli').innerHTML = listaClientes(); }; };
  M.acts.nuevoServicio = b => { const c = M.cliente(b.id); M.ag = { coords: null, sel: null, clienteId: c.id, recs: null, pre: { nombre: c.nombre, tel: c.tel, tipo: c.tipo, empresa: c.empresa, dir: c.dirs[0] } }; const d = c.dirs[0]; if (d && M.tieneCoords(d)) M.ag.coords = { lat: d.lat, lng: d.lng, verif: d.verif }; M.cerrar(); M.ir('agendar'); };
  M.acts.duplicar = b => {
    const t = turno(b.id), c = M.cliente(t.clienteId), d = M.dirDe(t);
    M.ag = { coords: M.tieneCoords(d) ? { lat: d.lat, lng: d.lng, verif: d.verif } : null, sel: null, clienteId: c.id, recs: null, pre: { nombre: c.nombre, tel: c.tel, tipo: c.tipo, empresa: c.empresa, dir: d, inmueble: t.inmueble, plaga: t.plaga, servicio: t.servicio, plan: t.plan, dur: t.dur, valor: t.valor, pago: t.pagoPrevisto, obs: t.obs } };
    M.cerrar(); M.ir('agendar');
  };
  M.acts.nuevoCliente = () => M.abrir(`<h3>Nuevo cliente</h3><form data-form="cliente"><input type="hidden" name="id">${formCliente({})}<p class="mut">Para sumar una dirección, agendá un servicio: la dirección queda guardada en la ficha.</p><div class="fila"><button type="button" class="btn fijo" data-act="cerrar">Volver</button><button class="btn p fijo">Guardar</button></div></form>`);
  M.acts.editarCliente = b => { const c = M.cliente(b.id); M.abrir(`<h3>Editar cliente</h3><form data-form="cliente"><input type="hidden" name="id" value="${c.id}">${formCliente(c)}<div class="fila"><button type="button" class="btn fijo" data-act="cerrar">Volver</button><button class="btn p fijo">Guardar</button></div></form>`); };
  const formCliente = c => `<div class="fila"><label>Nombre y apellido<input name="nombre" required value="${esc(c.nombre)}"></label><label>Teléfono principal<input name="tel" required value="${esc(c.tel)}"></label></div>
    <div class="fila"><label>Teléfono alternativo<input name="tel2" value="${esc(c.tel2)}"></label><label>Correo<input name="email" type="email" value="${esc(c.email)}"></label></div>
    <div class="fila"><label>Tipo<select name="tipo">${['Particular', 'Empresa', 'Institución'].map(x => `<option ${x === c.tipo ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label>Empresa o institución<input name="empresa" value="${esc(c.empresa)}"></label><label>Contacto<input name="contacto" value="${esc(c.contacto)}"></label></div>
    <label>Observaciones permanentes (mascotas, accesos, horarios preferidos…)<textarea name="obs">${esc(c.obs)}</textarea></label>`;
  M.forms.cliente = fd => {
    const tel = M.telKey(fd.get('tel')), id = fd.get('id');
    const dup = M.db.clientes.find(c => c.id !== id && M.telKey(c.tel) === tel);
    if (dup) return M.toast('Ese teléfono ya pertenece a ' + dup.nombre + '.', true);
    const datos = { nombre: fd.get('nombre'), tel: fd.get('tel'), tel2: fd.get('tel2'), email: fd.get('email'), tipo: fd.get('tipo'), empresa: fd.get('empresa'), contacto: fd.get('contacto'), obs: fd.get('obs') };
    if (id) { Object.assign(M.cliente(id), datos); M.log('Cliente editado', datos.nombre); }
    else { M.db.clientes.push(Object.assign({ id: M.uid(), dirs: [], creado: new Date().toISOString() }, datos)); M.log('Cliente creado', datos.nombre); }
    M.guardar(); M.cerrar(); M.render(); M.toast('Cliente guardado.');
  };
  M.acts.ficha = b => {
    const c = M.cliente(b.id); if (!c) return;
    const ts = sorted(M.db.turnos.filter(t => t.clienteId === c.id));
    const fin = M.puede('finanzas');
    const total = ts.filter(t => t.estado === 'realizado').reduce((s, t) => s + C.cobrado(t.id, M.db.cobros), 0);
    M.abrir(`<h3>${esc(c.nombre)} ${c.demo ? '<span class="tag demo">DEMO</span>' : ''}</h3>
      <div class="mut">${esc(c.tipo || '')}${c.empresa ? ' · ' + esc(c.empresa) : ''}${c.contacto ? ' · contacto: ' + esc(c.contacto) : ''}</div>
      <div>Tel. ${esc(c.tel)}${c.tel2 ? ' · alt. ' + esc(c.tel2) : ''}${c.email ? ' · ' + esc(c.email) : ''}</div>
      ${c.obs ? `<div class="aviso">Permanente: ${esc(c.obs)}</div>` : ''}
      <div class="sec">Notas</div>
      <textarea id="nota-nueva" placeholder="Escribí una nota sobre este cliente (cómo es, qué pidió, qué hay que recordar…)"></textarea>
      <div class="acciones" style="margin:6px 0"><button class="btn s p" data-act="agregarNota" data-id="${c.id}">Agregar nota</button></div>
      ${(c.notas || []).slice().reverse().map(n => `<div class="tarjeta"><div style="white-space:pre-wrap">${esc(n.texto)}</div><div class="mut" style="margin-top:6px">${new Date(n.cuando).toLocaleString('es-AR', { timeZone: C.TZ, dateStyle: 'short', timeStyle: 'short' })} · ${esc(n.por || '')}${n.editada ? ' · editada' : ''}</div><div class="acciones"><button class="btn s" data-act="editarNota" data-c="${c.id}" data-n="${n.id}">Editar</button><button class="btn s r" data-act="borrarNota" data-c="${c.id}" data-n="${n.id}">Borrar</button></div></div>`).join('') || '<div class="mut">Todavía no hay notas.</div>'}
      <div class="sec">Direcciones</div>${c.dirs.map(d => `<div class="tarjeta"><div class="mut">Dirección (lo que se busca en el mapa)</div><b>${esc([`${d.calle || ''} ${d.altura || ''}`.trim(), d.localidad].filter(Boolean).join(', ') || 'Sin dirección')}</b>${M.dirUnidad(d) ? '<div class="mut" style="margin-top:6px">Unidad</div><div>' + esc(M.dirUnidad(d)) + '</div>' : ''}${d.ref ? '<div class="mut" style="margin-top:6px">Referencias</div><div>' + esc(d.ref) + '</div>' : ''}<div class="mut" style="margin-top:6px">${M.tieneCoords(d) ? 'Ubicación ' + (d.verif || '') : 'Sin ubicar en el mapa'}</div><div class="acciones"><a class="btn s" target="_blank" rel="noopener" href="${esc(M.mapsUrl(d))}">Ver en Google Maps</a><button class="btn s" data-act="editarDir" data-c="${c.id}" data-d="${d.id}">Editar y buscar dirección</button></div></div>`).join('') || '<div class="mut">Sin direcciones.</div>'}
      <div class="acciones"><button class="btn s p" data-act="nuevoServicio" data-id="${c.id}">Agendar servicio</button><button class="btn s" data-act="editarCliente" data-id="${c.id}">Editar datos</button><a class="btn s" target="_blank" rel="noopener" href="${esc(M.waUrl(c.tel, ''))}">WhatsApp</a><a class="btn s" href="tel:${esc(c.tel)}">Llamar</a></div>
      <div class="sec">Historial (${ts.length})${fin ? ' · cobrado en servicios realizados: ' + M.money(total) : ''}</div>
      ${ts.map(t => `<div class="tarjeta"><div class="cabecera-dia"><b>${M.fechaCorta(t.fecha)} ${C.aHora(t.ini)}</b>${M.badge(t.estado)}</div>
        <div class="mut">${esc(t.servicio)} · ${esc(t.plaga || '')}${fin ? ' · ' + M.money(t.valor) + ' (cobrado ' + M.money(C.cobrado(t.id, M.db.cobros)) + ')' : ''}</div>
        ${t.obs ? `<div class="mut">${esc(t.obs)}</div>` : ''}${t.cancel ? `<div class="mut">Cancelado por ${esc(t.cancel.por)}${t.cancel.motivo ? ': ' + esc(t.cancel.motivo) : ''}</div>` : ''}
        ${t.reprogramadoA ? '<div class="mut">Reprogramado: ver el turno nuevo.</div>' : ''}${t.reprogramadoDe ? '<div class="mut">Viene de una reprogramación.</div>' : ''}
        <div class="acciones"><button class="btn s" data-act="duplicar" data-id="${t.id}">Duplicar servicio</button></div></div>`).join('') || '<div class="mut">Todavía no tiene servicios.</div>'}
      <div class="fila" style="margin-top:10px"><button class="btn fijo" data-act="cerrar">Cerrar</button></div>`);
  };

  // ---- notas manuales del cliente ----
  M.acts.agregarNota = b => {
    const t = (M.$('#nota-nueva').value || '').trim(); if (!t) return M.toast('Escribí la nota primero.', true);
    const c = M.cliente(b.id); (c.notas = c.notas || []).push({ id: M.uid(), texto: t, cuando: new Date().toISOString(), por: M.quien() });
    M.log('Nota agregada', c.nombre); M.guardar(); M.acts.ficha({ id: c.id }); M.toast('Nota guardada.');
  };
  M.acts.editarNota = b => {
    const n = M.cliente(b.c).notas.find(x => x.id === b.n);
    M.abrir(`<h3>Editar nota</h3><form data-form="nota"><input type="hidden" name="c" value="${b.c}"><input type="hidden" name="n" value="${b.n}"><textarea name="texto" style="min-height:140px" required>${esc(n.texto)}</textarea><div class="fila" style="margin-top:10px"><button type="button" class="btn fijo" data-act="volverFicha" data-id="${b.c}">Cancelar</button><button class="btn p fijo">Guardar</button></div></form>`);
  };
  M.acts.volverFicha = b => M.acts.ficha({ id: b.id });
  M.forms.nota = fd => {
    const c = M.cliente(fd.get('c')), n = c.notas.find(x => x.id === fd.get('n')), t = String(fd.get('texto')).trim(); if (!t) return;
    n.texto = t; n.editada = true; M.log('Nota editada', c.nombre); M.guardar(); M.acts.ficha({ id: c.id });
  };
  M.acts.borrarNota = async b => {
    if (!(await M.confirmar('¿Borrar esta nota? No se puede recuperar.', 'Borrar'))) return M.acts.ficha({ id: b.c });
    const c = M.cliente(b.c); c.notas = c.notas.filter(x => x.id !== b.n); M.log('Nota borrada', c.nombre); M.guardar(); M.acts.ficha({ id: c.id });
  };

  // ---- editar dirección: la dirección va separada de la unidad ----
  M.acts.editarDir = b => {
    const c = M.cliente(b.c), d = c.dirs.find(x => x.id === b.d), v = k => esc(d[k] || '');
    M.abrir(`<h3>Dirección de ${esc(c.nombre)}</h3><form data-form="dir"><input type="hidden" name="c" value="${c.id}"><input type="hidden" name="d" value="${d.id}">
      <div class="sec" style="margin-top:0">Dirección (esto es lo único que se busca en el mapa)</div>
      <div class="fila"><label>Calle<input name="calle" id="d-calle" value="${v('calle')}"></label><label>Altura<input name="altura" id="d-altura" inputmode="numeric" value="${v('altura')}"></label></div>
      <div class="fila"><label>Localidad<input name="localidad" id="d-localidad" value="${v('localidad')}"></label><label>Provincia<input name="provincia" id="d-provincia" value="${v('provincia')}"></label></div>
      <div class="acciones" style="margin-top:8px"><button type="button" class="btn p" data-act="buscarDir">Buscar dirección en el mapa</button><span id="d-est" class="mut">${M.tieneCoords(d) ? 'Ubicación ' + esc(d.verif || '') + ' guardada.' : 'Sin ubicar.'}</span></div>
      <div class="sec">Unidad (no se busca en el mapa)</div>
      <div class="fila"><label>Monoblock / Torre<input name="torre" value="${v('torre')}"></label><label>Piso<input name="piso" value="${v('piso')}"></label><label>Depto.<input name="depto" value="${v('depto')}"></label></div>
      <label>Referencias (portón, pasillo, entre calles…)<input name="ref" value="${v('ref')}"></label>
      <div class="fila"><label>Barrio<input name="barrio" value="${v('barrio')}"></label><label>Zona<input name="zona" value="${v('zona')}"></label></div>
      ${d.textoOrig ? `<div class="mut" style="margin-top:8px">Como figuraba en la planilla: ${esc(d.textoOrig)}</div>` : ''}
      <div class="fila" style="margin-top:12px"><button type="button" class="btn fijo" data-act="cerrar">Cancelar</button><button class="btn p fijo">Guardar dirección</button></div></form>`);
    M._dirEdit = { c: c.id, d: d.id, coords: null };
  };
  M.acts.buscarDir = async () => {
    const g = id => (M.$('#' + id).value || '').trim(), est = M.$('#d-est');
    if (!g('d-calle')) { est.textContent = 'Escribí la calle.'; return; }
    est.textContent = 'Buscando…';
    try {
      const r = await M.localizar({ calle: g('d-calle'), altura: g('d-altura'), localidad: g('d-localidad'), provincia: g('d-provincia') });
      if (!r) { M._dirEdit.coords = null; est.innerHTML = '<span style="color:var(--cancelado)">No se encontró. Revisá la calle y la altura (sin piso ni depto).</span>'; return; }
      M._dirEdit.coords = r; est.innerHTML = r.verif === 'verificada' ? '<span style="color:var(--verde)">Encontrada: ubicación verificada.</span>' : '<span style="color:var(--pendiente)">Encontrada, pero aproximada (no se halló esa altura exacta).</span>';
    } catch (e) { est.innerHTML = '<span style="color:var(--cancelado)">El buscador no responde ahora. Probá de nuevo en un rato.</span>'; }
  };
  M.forms.dir = fd => {
    const c = M.cliente(fd.get('c')), d = c.dirs.find(x => x.id === fd.get('d')), antes = M.dirBusqueda(d);
    ['calle', 'altura', 'localidad', 'provincia', 'torre', 'piso', 'depto', 'ref', 'barrio', 'zona'].forEach(k => { d[k] = String(fd.get(k) || '').trim(); });
    d.partida = true; delete d.errLoc;
    const nueva = M._dirEdit && M._dirEdit.coords;
    if (nueva) { d.lat = nueva.lat; d.lng = nueva.lng; d.verif = nueva.verif; delete d.noEncontrada; }
    else if (M.dirBusqueda(d) !== antes) { d.lat = null; d.lng = null; d.verif = ''; delete d.noEncontrada; } // cambió la dirección: hay que volver a ubicarla
    M.log('Dirección editada', c.nombre); M.guardar(); M._dirEdit = null; M.acts.ficha({ id: c.id }); M.toast('Dirección guardada.');
  };

  // ================= MAPA Y RECORRIDOS =================
  const parada = d => M.tieneCoords(d) && ['verificada', 'manual'].includes(d.verif) ? `${d.lat},${d.lng}` : M.dirBusqueda(d);
  M.vistas.mapa = () => {
    const f = M.est.mapaFecha, l = M.filtrar(M.turnosDe(f), true).filter(t => C.ocupa(t)), cfg = M.db.config;
    const stops = l.map(t => M.dirDe(t)).filter(Boolean);
    let link = '';
    if (stops.length) {
      const dest = parada(stops[stops.length - 1]), way = stops.slice(0, -1).map(parada).join('|'), ori = cfg.inicio && cfg.inicio.texto ? parada(cfg.inicio.lat != null ? { lat: cfg.inicio.lat, lng: cfg.inicio.lng, verif: 'manual' } : { calle: cfg.inicio.texto }) : '';
      link = 'https://www.google.com/maps/dir/?api=1&travelmode=driving' + (ori ? '&origin=' + encodeURIComponent(ori) : '') + '&destination=' + encodeURIComponent(dest) + (way ? '&waypoints=' + encodeURIComponent(way) : '');
    }
    return `<h2>Mapa y recorridos</h2><div class="fila"><label>Fecha<input type="date" id="mp-fecha" value="${f}"></label></div>
      <div class="mut">Punto de partida: ${cfg.inicio && cfg.inicio.texto ? esc(cfg.inicio.texto) + (cfg.inicio.lat != null ? '' : ' (sin localizar)') : 'no configurado (Configuración)'}</div>
      <div class="acciones" style="margin:10px 0">${link ? `<a class="btn p" target="_blank" rel="noopener" href="${esc(link)}">Ver recorrido del día</a>` : ''}${M.esAdmin() ? '<button class="btn" data-act="reorg">REORGANIZAR MI DÍA</button>' : ''}</div>
      ${stops.length > 10 ? '<div class="aviso">Google Maps admite hasta 9 paradas intermedias por enlace; el recorrido puede quedar cortado.</div>' : ''}
      <div id="reorg"></div>
      <div id="mapa-est" class="mut" style="margin-top:8px"></div><div id="mapa-dia" class="mapa"></div><div class="mut">Los números siguen el orden actual de la agenda; el círculo punteado marca la zona según tus clientes ya localizados. No es una ruta optimizada.</div>
      <div class="sec">Orden actual (${l.length})</div>
      ${l.map((t, i) => { const c = M.cliente(t.clienteId), d = M.dirDe(t); return `<div class="tarjeta"><div class="cabecera-dia"><b>${i + 1}. ${C.aHora(t.ini)} · ${esc(c ? c.nombre : '')}</b>${M.badge(t.estado)}</div><div class="mut">${esc(M.dirCompleta(d || {}))} · ${M.tieneCoords(d) ? 'ubicación ' + d.verif : 'SIN LOCALIZAR'}</div><div class="acciones"><a class="btn s" target="_blank" rel="noopener" href="${esc(M.mapsUrl(d || {}))}">Cómo llegar</a></div></div>`; }).join('') || '<div class="tarjeta mut">No hay servicios en esta fecha.</div>'}`;
  };
  M.post.mapa = () => { M.$('#mp-fecha').onchange = e => { if (e.target.value) { M.est.mapaFecha = e.target.value; M.render(); } }; };

  M.acts.reorg = async () => {
    const f = M.est.mapaFecha, box = M.$('#reorg'), act = M.activosDe(f), mov = act.filter(t => t.estado === 'pendiente').sort((a, b) => a.ini - b.ini);
    if (act.length < 2) { box.innerHTML = '<div class="aviso">Hace falta al menos 2 servicios para reorganizar.</div>'; return; }
    if (!mov.length) { box.innerHTML = '<div class="aviso">No hay servicios pendientes para mover. Los confirmados no se modifican.</div>'; return; }
    const faltan = act.filter(t => !M.tieneCoords(M.dirDe(t)));
    if (faltan.length) { box.innerHTML = `<div class="aviso mal">No se puede calcular: ${faltan.length} servicio(s) sin dirección localizada.</div>`; return; }
    box.innerHTML = '<div class="mut">Calculando rutas…</div>';
    const usaInicio = M.tieneInicio(), puntos = M.puntosDe(act, null, usaInicio), mat = await M.matriz(puntos);
    if (!mat) { box.innerHTML = '<div class="aviso mal">El servicio de rutas no está disponible. No se muestra ninguna secuencia como optimizada porque no se calculó.</div>'; return; }
    const trasl = M.armarTrasl(puntos, mat), fijos = act.filter(t => t.estado !== 'pendiente'), nuevos = {}, sinLugar = [];
    let linea = fijos.map(t => ({ id: t.id, ini: t.ini, dur: t.dur }));
    for (const t of mov) {
      const tr = (a, b) => trasl(a === 'nuevo' ? t.id : a, b === 'nuevo' ? t.id : b);
      const gaps = C.candidatosDia({ activos: linea, dur: t.dur, jornada: M.jornada(), bloqueos: M.bloqueos(), trasl: tr, usaInicio }).filter(g => g.valid.length);
      if (!gaps.length) { sinLugar.push(t); linea.push({ id: t.id, ini: t.ini, dur: t.dur }); nuevos[t.id] = t.ini; continue; }
      gaps.sort((a, b) => (a.detour == null ? 1e6 : a.detour) - (b.detour == null ? 1e6 : b.detour) || a.valid[0] - b.valid[0]);
      linea.push({ id: t.id, ini: gaps[0].valid[0], dur: t.dur }); nuevos[t.id] = gaps[0].valid[0];
    }
    const ids = l => (usaInicio ? ['inicio'] : []).concat([...l].sort((a, b) => a.ini - b.ini).map(x => x.id));
    const antes = C.totalRecorrido(ids(act), trasl), desp = C.totalRecorrido(ids(linea), trasl);
    const cambios = mov.filter(t => nuevos[t.id] !== t.ini);
    M._reorg = { f, nuevos, cambios: cambios.map(t => t.id) };
    const fila = x => { const t = turno(x.id), c = M.cliente(t.clienteId), fijo = t.estado !== 'pendiente'; return `<tr><td>${C.aHora(t.ini)}</td><td>${C.aHora(x.ini)}${x.ini !== t.ini ? ' <b style="color:var(--verde)">cambia</b>' : ''}</td><td>${esc(c.nombre)}</td><td>${fijo ? 'No se mueve (' + M.ESTADOS[t.estado] + ')' : 'Pendiente'}</td></tr>`; };
    box.innerHTML = `<div class="tarjeta"><h3>Propuesta para ${M.fechaCorta(f)}</h3>
      <div class="mut">Tiempo total de traslado (ruta calculada): hoy <b>${antes == null ? '—' : antes + ' min'}</b> → propuesta <b>${desp == null ? '—' : desp + ' min'}</b>${antes != null && desp != null ? ` (${desp <= antes ? 'ahorra ' + (antes - desp) : 'suma ' + (desp - antes)} min)` : ''}</div>
      <div class="scroll-x"><table><tr><th>Hoy</th><th>Propuesta</th><th>Cliente</th><th>Estado</th></tr>${ids(linea).filter(i => i !== 'inicio').map(i => fila(linea.find(x => x.id === i))).join('')}</table></div>
      ${sinLugar.length ? `<div class="aviso">${sinLugar.length} servicio(s) no encontraron un horario mejor y quedan como están.</div>` : ''}
      ${cambios.length ? `<div class="aviso">Solo se mueven servicios pendientes. Los confirmados, en camino y realizados no se tocan. Nada cambia hasta que apruebes.</div><button class="btn p" data-act="aplicarReorg">Aprobar y aplicar ${cambios.length} cambio(s)</button>` : '<div class="aviso bien">Tu día ya está bien organizado: no hay cambios que mejoren el recorrido.</div>'}</div>`;
  };
  M.acts.aplicarReorg = async () => {
    const r = M._reorg; if (!r || !(await M.confirmar(`¿Aplicar ${r.cambios.length} cambio(s) de horario en servicios pendientes?`, 'Aplicar'))) return;
    r.cambios.forEach(id => { const t = turno(id), n = r.nuevos[id]; (t.historial = t.historial || []).push({ cuando: new Date().toISOString(), por: M.quien(), cambio: `Reorganizar mi día: ${C.aHora(t.ini)} → ${C.aHora(n)}` }); t.ini = n; });
    M.log('Reorganizar mi día', r.f); M.guardar(); M._reorg = null; M.render(); M.toast('Horarios actualizados.');
  };

  // ================= COBROS =================
  M.est.medio = '';
  M.vistas.cobros = () => {
    const hoy = M.hoy(), lun = C.sumarDias(hoy, -((C.diaSemana(hoy) + 6) % 7)), mes = hoy.slice(0, 7), med = M.est.medio;
    const vig = M.db.cobros.filter(c => !c.anulado && (!med || c.medio === med));
    const suma = f => vig.filter(f).reduce((s, c) => s + c.monto, 0);
    const pend = M.db.turnos.filter(t => t.estado === 'realizado' && M.saldo(t) > 0);
    const totalPend = pend.reduce((s, t) => s + M.saldo(t), 0);
    const realizados = M.db.turnos.filter(t => t.estado === 'realizado');
    return `<h2>Control de cobros</h2>
    <div class="tiles"><div class="tile"><b>${M.money(suma(c => c.fecha === hoy))}</b><span>Recaudación de hoy</span></div><div class="tile"><b>${M.money(suma(c => c.fecha >= lun && c.fecha <= C.sumarDias(lun, 6)))}</b><span>Esta semana</span></div><div class="tile"><b>${M.money(suma(c => c.fecha.startsWith(mes)))}</b><span>Este mes</span></div><div class="tile"><b>${M.money(totalPend)}</b><span>Dinero pendiente</span></div></div>
    <div class="mut" style="margin-top:6px">${realizados.length} servicio(s) realizados · ${realizados.length - pend.length} cobrados completos · ${pend.length} con saldo. Recaudación no es ganancia neta. Un servicio realizado no se considera cobrado hasta que se registra el pago.</div>
    <div class="fila" style="margin-top:10px"><label>Filtrar por medio<select data-chg="medio"><option value="">Todos</option>${['Efectivo', 'Transferencia', 'Otro'].map(m => `<option ${m === med ? 'selected' : ''}>${m}</option>`).join('')}</select></label></div>
    <div class="sec">Realizados con saldo pendiente</div>
    ${pend.map(t => { const c = M.cliente(t.clienteId); return `<div class="tarjeta"><div class="cabecera-dia"><b>${esc(c.nombre)}</b><span>${M.fechaCorta(t.fecha)}</span></div><div>Valor ${M.money(t.valor)} · cobrado ${M.money(C.cobrado(t.id, M.db.cobros))} · <b style="color:var(--pendiente)">saldo ${M.money(M.saldo(t))}</b></div><div class="acciones"><button class="btn s p" data-act="cobro" data-id="${t.id}">Registrar cobro</button></div></div>`; }).join('') || '<div class="tarjeta mut">No hay saldos pendientes.</div>'}
    <div class="sec">Movimientos</div>
    ${sorted(M.db.cobros.map(c => Object.assign({}, c, { ini: 0 }))).filter(c => !med || c.medio === med).map(c => { const cl = M.cliente(c.clienteId); return `<div class="tarjeta" ${c.anulado ? 'style="opacity:.5"' : ''}><div class="cabecera-dia"><b>${M.money(c.monto)}</b><span>${esc(c.medio)} · ${M.fechaCorta(c.fecha)}</span></div><div class="mut">${esc(cl ? cl.nombre : '')}${c.obs ? ' · ' + esc(c.obs) : ''} · registró ${esc(c.por || '')}${c.anulado ? ` · ANULADO (${esc(c.anulado.motivo || 'sin motivo')})` : ''}</div>${!c.anulado && M.esAdmin() ? `<button class="btn s r" data-act="anularCobro" data-id="${c.id}">Anular</button>` : ''}</div>`; }).join('') || '<div class="tarjeta mut">Todavía no hay cobros registrados.</div>'}`;
  };
  M.chg.medio = s => { M.est.medio = s.value; M.render(); };
  M.acts.cobro = b => {
    const t = turno(b.id), c = M.cliente(t.clienteId), s = M.saldo(t);
    M.abrir(`<h3>Registrar cobro</h3><div class="mut">${esc(c.nombre)} · valor ${M.money(t.valor)} · saldo ${M.money(s)}</div>${t.estado !== 'realizado' ? '<div class="aviso">Este servicio todavía no está marcado como realizado.</div>' : ''}
    <form data-form="cobro"><input type="hidden" name="id" value="${t.id}"><div class="fila"><label>Monto ($)<input type="number" name="monto" min="1" required value="${Math.max(s, 0) || ''}"></label><label>Medio<select name="medio"><option>Efectivo</option><option>Transferencia</option><option>Otro</option></select></label><label>Fecha<input type="date" name="fecha" value="${M.hoy()}" required></label></div>
    <label>Observaciones<input name="obs"></label><p class="mut">Si el monto es menor al saldo queda registrado como pago parcial.</p><div class="fila"><button type="button" class="btn fijo" data-act="cerrar">Volver</button><button class="btn p fijo">Registrar</button></div></form>`);
  };
  M.forms.cobro = fd => {
    const t = turno(fd.get('id')), monto = +fd.get('monto');
    if (!(monto > 0)) return M.toast('El monto debe ser mayor a 0.', true);
    if (monto > M.saldo(t)) return M.toast('El monto supera el saldo pendiente (' + M.money(M.saldo(t)) + ').', true);
    M.db.cobros.push({ id: M.uid(), turnoId: t.id, clienteId: t.clienteId, monto, medio: fd.get('medio'), fecha: fd.get('fecha'), obs: fd.get('obs'), por: M.quien(), cuando: new Date().toISOString(), demo: t.demo });
    M.log('Cobro registrado', `${M.cliente(t.clienteId).nombre} ${M.money(monto)} ${fd.get('medio')}`); M.guardar(); M.cerrar(); M.render(); M.toast(monto < M.saldo(t) + monto ? 'Cobro registrado. Saldo: ' + M.money(M.saldo(t)) : '');
  };
  M.acts.anularCobro = b => M.abrir(`<h3>Anular cobro</h3><form data-form="anular"><input type="hidden" name="id" value="${b.id}"><label>Motivo<input name="motivo" required></label><p class="mut">El movimiento queda en el historial, marcado como anulado.</p><div class="fila"><button type="button" class="btn fijo" data-act="cerrar">Volver</button><button class="btn r fijo">Anular</button></div></form>`);
  M.forms.anular = fd => { const c = M.db.cobros.find(x => x.id === fd.get('id')); c.anulado = { motivo: fd.get('motivo'), por: M.quien(), cuando: new Date().toISOString() }; M.log('Cobro anulado', M.money(c.monto)); M.guardar(); M.cerrar(); M.render(); };

  // ================= EMPLEADOS =================
  M.vistas.empleados = () => `<h2>Empleados</h2>
    <div class="aviso">“Ver como” muestra cómo se vería la app para un empleado. La protección real de los datos (inicio de sesión y permisos en el servidor) todavía no está conectada.</div>
    ${M.db.empleados.map(e => `<div class="tarjeta"><div class="cabecera-dia"><b>${esc(e.nombre)}</b> ${e.demo ? '<span class="tag demo">DEMO</span>' : ''}<span class="mut">${esc(e.tel || '')}</span></div>
      <div class="mut">Ve sus servicios asignados, direcciones, teléfono y observaciones.${e.permisos.finanzas ? ' · Puede ver finanzas.' : ''}${e.permisos.agendar ? ' · Puede agendar.' : ''}</div>
      <div class="acciones"><button class="btn s" data-act="verComo" data-id="${e.id}">Ver como este empleado</button><button class="btn s" data-act="permisos" data-id="${e.id}">Permisos</button><button class="btn s r" data-act="quitarEmp" data-id="${e.id}">Quitar</button></div></div>`).join('') || '<div class="tarjeta mut">Todavía no hay empleados.</div>'}
    <div class="sec">Agregar empleado</div><form data-form="empleado" class="tarjeta"><div class="fila"><label>Nombre<input name="nombre" required></label><label>Teléfono<input name="tel"></label></div><div class="fila"><label style="flex-direction:row;gap:6px"><input type="checkbox" name="finanzas" style="width:auto;min-height:0"> Puede ver finanzas</label><label style="flex-direction:row;gap:6px"><input type="checkbox" name="agendar" style="width:auto;min-height:0"> Puede agendar clientes</label></div><button class="btn p" style="margin-top:8px">Agregar</button></form>
    <div class="sec">Registro de actividad (últimos 15)</div>
    ${[...M.db.actividad].reverse().slice(0, 15).map(a => `<div class="mut">${new Date(a.cuando).toLocaleString('es-AR', { timeZone: C.TZ })} · ${esc(a.usuario)} · ${esc(a.accion)} ${esc(a.detalle)}</div>`).join('') || '<div class="mut">Sin actividad.</div>'}`;
  M.forms.empleado = fd => { M.db.empleados.push({ id: M.uid(), nombre: fd.get('nombre'), tel: fd.get('tel'), permisos: { finanzas: fd.has('finanzas'), agendar: fd.has('agendar') } }); M.log('Empleado creado', fd.get('nombre')); M.guardar(); M.render(); };
  M.acts.verComo = b => { M.sesion.verComo = b.id; M.toast('Viendo como ' + M.quien()); location.hash = 'agenda'; M.render(); };
  M.acts.volverAdmin = () => { M.sesion.verComo = null; M.render(); };
  M.acts.quitarEmp = async b => { if (await M.confirmar('¿Quitar este empleado? Sus servicios quedan sin asignar.', 'Quitar')) { M.db.turnos.forEach(t => { if (t.empleadoId === b.id) t.empleadoId = ''; }); M.db.empleados = M.db.empleados.filter(e => e.id !== b.id); M.guardar(); M.render(); } };
  M.acts.permisos = b => { const e = M.db.empleados.find(x => x.id === b.id); M.abrir(`<h3>Permisos de ${esc(e.nombre)}</h3><form data-form="permisos"><input type="hidden" name="id" value="${e.id}"><label style="flex-direction:row;gap:6px"><input type="checkbox" name="finanzas" ${e.permisos.finanzas ? 'checked' : ''} style="width:auto;min-height:0"> Puede ver finanzas</label><label style="flex-direction:row;gap:6px"><input type="checkbox" name="agendar" ${e.permisos.agendar ? 'checked' : ''} style="width:auto;min-height:0"> Puede agendar clientes</label><div class="fila" style="margin-top:10px"><button type="button" class="btn fijo" data-act="cerrar">Volver</button><button class="btn p fijo">Guardar</button></div></form>`); };
  M.forms.permisos = fd => { const e = M.db.empleados.find(x => x.id === fd.get('id')); e.permisos = { finanzas: fd.has('finanzas'), agendar: fd.has('agendar') }; M.log('Permisos cambiados', e.nombre); M.guardar(); M.cerrar(); M.render(); };

  // ================= SERVICIOS RECURRENTES =================
  const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  M.vistas.recurrentes = () => `<h2>Servicios recurrentes</h2>
    ${M.db.planes.map(p => { const c = M.cliente(p.clienteId); return `<div class="tarjeta"><div class="cabecera-dia"><b>${esc(c ? c.nombre : '(cliente borrado)')}</b><span class="tag">${p.activo ? 'Activo' : 'Pausado'}</span></div>
      <div class="mut">${esc(p.servicio)} · ${esc(p.plaga || '')} · ${p.frec}${p.frec === 'Mensual' ? ' (' + (p.nmes === 5 ? 'último' : p.nmes + '.º') + ' ' + DIAS[p.dow].toLowerCase() + ')' : p.frec === 'Personalizada' ? ' (cada ' + p.cada + ' días)' : ' (' + DIAS[p.dow].toLowerCase() + ')'} · ${p.hora} HS${M.puede('finanzas') ? ' · ' + M.money(p.precio) : ''}</div>
      <div class="acciones"><button class="btn s p" data-act="planGen" data-id="${p.id}">Generar próximos turnos</button><button class="btn s" data-act="planPausa" data-id="${p.id}">${p.activo ? 'Pausar' : 'Reactivar'}</button><button class="btn s r" data-act="planBorrar" data-id="${p.id}">Eliminar plan</button></div></div>`; }).join('') || '<div class="tarjeta mut">Todavía no hay planes. Para armar uno, el cliente tiene que estar cargado con su dirección.</div>'}
    <div class="sec">Nuevo plan</div>
    <form data-form="plan" class="tarjeta"><label>Cliente y dirección<select name="cd" required><option value="">Elegir…</option>${M.db.clientes.flatMap(c => c.dirs.map(d => `<option value="${c.id}|${d.id}">${esc(c.nombre)} — ${esc(M.dirTexto(d))}</option>`)).join('')}</select></label>
    <div class="fila"><label>Servicio<select name="servicio"><option>Fumigación</option><option>Desinfección</option><option>Desratización</option><option>Otro</option></select></label><label>Plaga<input name="plaga"></label>${M.puede('finanzas') ? '<label>Precio ($)<input type="number" name="precio" min="0"></label>' : ''}</div>
    <div class="fila"><label>Frecuencia<select name="frec"><option>Semanal</option><option>Quincenal</option><option>Mensual</option><option>Personalizada</option></select></label><label>Día habitual<select name="dow">${DIAS.map((d, i) => `<option value="${i}" ${i === 5 ? 'selected' : ''}>${d}</option>`).join('')}</select></label><label>Mensual: semana del mes<select name="nmes"><option value="1">1.ª</option><option value="2">2.ª</option><option value="3">3.ª</option><option value="4">4.ª</option><option value="5">Última</option></select></label><label>Personalizada: cada (días)<input type="number" name="cada" min="1" value="30"></label></div>
    <div class="fila"><label>Hora preferida<input type="time" step="900" name="hora" value="09:00" required></label><label>Inicio<input type="date" name="inicio" value="${M.hoy()}" required></label><label>Fin (opcional)<input type="date" name="fin"></label></div>
    <label>Observaciones<input name="obs"></label><button class="btn p" style="margin-top:8px">Crear plan</button></form>`;
  M.forms.plan = fd => {
    const [cid, did] = String(fd.get('cd')).split('|');
    M.db.planes.push({ id: M.uid(), clienteId: cid, dirId: did, servicio: fd.get('servicio'), plaga: fd.get('plaga'), precio: +fd.get('precio') || 0, frec: fd.get('frec'), dow: +fd.get('dow'), nmes: +fd.get('nmes'), cada: +fd.get('cada') || 30, hora: fd.get('hora'), inicio: fd.get('inicio'), fin: fd.get('fin'), obs: fd.get('obs'), activo: true });
    M.log('Plan recurrente creado', M.cliente(cid).nombre); M.guardar(); M.render(); M.toast('Plan creado.');
  };
  M.acts.planPausa = b => { const p = M.db.planes.find(x => x.id === b.id); p.activo = !p.activo; M.guardar(); M.render(); };
  M.acts.planBorrar = async b => { if (await M.confirmar('¿Eliminar este plan? Los turnos ya generados se conservan.', 'Eliminar')) { M.db.planes = M.db.planes.filter(p => p.id !== b.id); M.guardar(); M.render(); } };
  function ocurrencias(p, n) {
    const hoy = M.hoy(), desde = p.inicio > hoy ? p.inicio : hoy, out = [];
    if (p.frec === 'Mensual') {
      let [a, m] = desde.slice(0, 7).split('-').map(Number); m--;
      for (let i = 0; i < 24 && out.length < n; i++) { const f = C.nesimoDiaDelMes(a + Math.floor((m + i) / 12), (m + i) % 12, p.dow, p.nmes); if (f && f >= desde && (!p.fin || f <= p.fin)) out.push(f); }
    } else if (p.frec === 'Personalizada') {
      let f = p.inicio; while (f < desde) f = C.sumarDias(f, p.cada);
      while (out.length < n && (!p.fin || f <= p.fin)) { out.push(f); f = C.sumarDias(f, p.cada); }
    } else {
      const paso = p.frec === 'Semanal' ? 7 : 14; let f = p.inicio; while (C.diaSemana(f) !== p.dow) f = C.sumarDias(f, 1);
      while (f < desde) f = C.sumarDias(f, paso);
      while (out.length < n && (!p.fin || f <= p.fin)) { out.push(f); f = C.sumarDias(f, paso); }
    }
    return out;
  }
  M.acts.planGen = async b => {
    const p = M.db.planes.find(x => x.id === b.id), c = M.cliente(p.clienteId), d = c.dirs.find(x => x.id === p.dirId) || c.dirs[0], ini = C.aMin(p.hora), dur = M.durDefault(), res = [];
    if (!p.activo) return M.toast('El plan está pausado.', true);
    M.abrir('<div class="mut">Comprobando disponibilidad…</div>');
    for (const f of ocurrencias(p, 3)) {
      if (M.db.turnos.some(t => t.planId === p.id && t.fechaPlan === f)) { res.push({ f, estado: 'ya' }); continue; }
      if (!M.db.config.dias.includes(C.diaSemana(f))) { res.push({ f, estado: 'conflicto', motivo: 'Es un día no laboral.', alt: [] }); continue; }
      if (!M.tieneCoords(d)) { res.push({ f, estado: 'sinverif', motivo: 'La dirección no está localizada: no se puede verificar el traslado.' }); continue; }
      const act = M.activosDe(f), usaInicio = M.tieneInicio(), puntos = M.puntosDe(act, d, usaInicio), mat = await M.matriz(puntos), trasl = M.armarTrasl(puntos, mat);
      const gaps = C.candidatosDia({ activos: act.map(t => ({ id: t.id, ini: t.ini, dur: t.dur })), dur, jornada: M.jornada(), bloqueos: M.bloqueos(), trasl, usaInicio });
      if (gaps.some(g => g.valid.includes(ini))) res.push({ f, estado: 'ok' });
      else if (gaps.some(g => g.sinTraslado) && !gaps.some(g => g.valid.length)) res.push({ f, estado: 'sinverif', motivo: 'No se pudo calcular el traslado ese día.' });
      else res.push({ f, estado: 'conflicto', motivo: 'El horario habitual no está disponible.', alt: gaps.flatMap(g => g.valid.slice(0, 1)).slice(0, 3) });
    }
    M._planGen = { p, res, dur };
    M.abrir(`<h3>Próximos turnos de ${esc(c.nombre)}</h3>${res.map(r => `<div class="tarjeta"><b>${M.fechaLarga(r.f)} ${p.hora} HS</b><br>${r.estado === 'ok' ? '<span style="color:var(--verde)">Disponible</span>' : r.estado === 'ya' ? '<span class="mut">Ya estaba generado</span>' : `<span style="color:var(--pendiente)">${esc(r.motivo)}</span>${r.alt && r.alt.length ? '<div class="mut">Alternativas ese día: ' + r.alt.map(C.aHora).join(', ') + '. Podés agendarlo a mano.</div>' : ''}`}</div>`).join('') || '<div class="mut">No hay fechas próximas.</div>'}
      <div class="mut">El plan no se modifica aunque haya conflictos.</div><div class="fila" style="margin-top:10px"><button class="btn fijo" data-act="cerrar">Cerrar</button>${res.some(r => r.estado === 'ok') ? '<button class="btn p fijo" data-act="planCrear">Crear los turnos disponibles</button>' : ''}</div>`);
  };
  M.acts.planCrear = () => {
    const { p, res, dur } = M._planGen; let n = 0;
    res.filter(r => r.estado === 'ok' && !M.db.turnos.some(t => t.planId === p.id && t.fechaPlan === r.f)).forEach(r => {
      M.db.turnos.push({ id: M.uid(), clienteId: p.clienteId, dirId: p.dirId, fecha: r.f, ini: C.aMin(p.hora), dur, plaga: p.plaga, servicio: p.servicio, inmueble: '', plan: p.frec, obs: p.obs, valor: p.precio, estado: 'pendiente', empleadoId: '', planId: p.id, fechaPlan: r.f, creado: { por: M.quien(), cuando: new Date().toISOString() }, historial: [{ cuando: new Date().toISOString(), por: M.quien(), cambio: 'Generado por plan recurrente' }] }); n++;
    });
    M.log('Turnos de plan generados', n + ''); M.guardar(); M.cerrar(); M.render(); M.toast(n + ' turno(s) creados como pendientes.');
  };
})();
