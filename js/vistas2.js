// MOBAL — agendar cliente (agenda inteligente) y acciones sobre turnos
(function () {
  const M = window.M, C = M.C, esc = M.esc;
  M.forms = {};
  M.ag = { coords: null, sel: null, clienteId: null, recs: null, pre: null };
  const digits = s => M.telKey(s);
  const val = id => { const e = M.$('#' + id); return e ? e.value.trim() : ''; };
  const opt = (arr, sel) => arr.map(x => `<option ${x === sel ? 'selected' : ''}>${esc(x)}</option>`).join('');

  // ---------- pantalla ----------
  M.vistas.agendar = () => {
    const cfg = M.db.config, p = M.ag.pre || {}, d = p.dir || {};
    const v = (x, def = '') => esc(x != null && x !== '' ? x : def);
    const sel = M.ag.sel;
    return `<h2>Agendar cliente</h2>
    <div class="sec">1. ¿Dónde es?</div>
    <div class="fila"><label>Calle<input id="f-calle" value="${v(d.calle)}" data-chg="dirCambio" autocomplete="off"></label><label>Altura<input id="f-altura" inputmode="numeric" value="${v(d.altura)}" data-chg="dirCambio"></label></div>
    <div class="fila"><label>Localidad<input id="f-localidad" list="loc" value="${v(d.localidad, cfg.localidades[0])}" data-chg="dirCambio"></label><datalist id="loc">${cfg.localidades.map(l => `<option>${esc(l)}</option>`).join('')}</datalist>
    <label>Zona (si el cliente te la dice)<input id="f-zona" list="zonas" placeholder="Ej: Sur, Centro" value="${v(d.zona)}" data-chg="zonaDias"></label><datalist id="zonas">${M.zonasConocidas().map(z => `<option>${esc(z)}</option>`).join('')}</datalist></div>
    <div class="fila"><label>Torre<input id="f-torre" value="${v(d.torre)}"></label><label>Piso<input id="f-piso" value="${v(d.piso)}"></label><label>Depto.<input id="f-depto" value="${v(d.depto)}"></label></div>
    <details><summary class="mut">Barrio, provincia y referencias</summary>
      <div class="fila"><label>Barrio<input id="f-barrio" value="${v(d.barrio)}"></label><label>Provincia<input id="f-provincia" value="${v(d.provincia, cfg.provincia)}"></label></div>
      <label>Referencias (portón, timbre, entre calles…)<input id="f-ref" value="${v(d.ref)}"></label>
      <div class="mut">El departamento y el piso no se usan para buscar en el mapa: solo la calle y la altura.</div></details>
    <div class="fila" style="margin-top:10px"><label>Buscar desde el día<input id="f-fecha" type="date" min="${M.hoy()}" value="${v(M.ag.fecha, M.hoy())}"></label><button class="btn p fijo" data-act="buscarDias">Buscar días y horarios</button><button class="btn fijo" data-act="verMaps">Ver en Google Maps</button></div>
    <div id="loc-est" class="mut" style="margin-top:6px"></div>
    <div id="zona-sug" class="mut" style="margin-top:6px"></div><div id="zona-dias">${M.pintarZonaDias()}</div>
    <div id="mapa-ag" class="mapa" hidden></div>
    <div id="recs">${M.ag.recs ? M.pintarRecs() : ''}</div>
    <details style="margin-top:8px"><summary class="mut">Opciones avanzadas (coordenadas y traslado manual)</summary>
      <div class="fila"><label>Latitud<input id="f-lat" inputmode="decimal"></label><label>Longitud<input id="f-lng" inputmode="decimal"></label><button class="btn fijo" data-act="coordManual">Usar estas coordenadas</button></div>
      <div class="mut">Sirve cuando el buscador no encuentra la dirección. Las copiás desde Google Maps (clic derecho sobre el punto).</div>
      <label>Traslado manual de respaldo (min)<input id="f-trasl" type="number" min="0" placeholder="solo si no hay ruta" value="${v(cfg.trasladoManual)}" data-chg="trasl"></label>
      <div class="mut">El traslado se calcula con la ruta real. El valor manual se usa solo si el servicio de rutas no responde.</div></details>
    <div class="sec">2. Cliente</div>
    <div id="dup"></div>
    <div class="fila"><label>Nombre y apellido<input id="f-nombre" value="${v(p.nombre)}" autocomplete="off"></label>
    <label>Teléfono<input id="f-tel" type="tel" inputmode="tel" value="${v(p.tel)}" data-chg="tel"></label></div>
    <div class="acciones" style="margin-top:8px"><button class="btn" data-act="guardarCliente">Guardar solo el cliente</button></div>
    <div class="mut">Alcanza con el nombre. Lo demás lo completás después desde la ficha.</div>
    <div class="sec">3. Servicio</div>
    <div class="fila"><label>Plaga<input id="f-plaga" list="plagas" value="${v(p.plaga)}"></label><datalist id="plagas"><option>Cucarachas<option>Roedores<option>Hormigas<option>Pulgas<option>Garrapatas<option>Mosquitos<option>Arañas</datalist>
    <label>Valor ($)<input id="f-valor" type="number" min="0" value="${v(p.valor)}"></label></div>
    <label style="margin-top:8px">Plan (si es mensual, elegí “Mensual”)<select id="f-plan">${opt(['Servicio único', 'Semanal', 'Quincenal', 'Mensual', 'Personalizado'], p.plan)}</select></label>
    <details><summary class="mut">Más datos del servicio</summary>
      <div class="fila"><label>Tipo de cliente<select id="f-tipo">${opt(['Particular', 'Empresa', 'Institución'], p.tipo)}</select></label>
      <label>Empresa o institución<input id="f-empresa" value="${v(p.empresa)}"></label></div>
      <div class="fila"><label>Tipo de inmueble<select id="f-inmueble">${opt(['Departamento', 'Casa', 'Local', 'Oficina', 'Otro'], p.inmueble)}</select></label>
      <label>Servicio solicitado<select id="f-servicio">${opt(['Fumigación', 'Desinfección', 'Desratización', 'Otro'], p.servicio)}</select></label>
</div>
      <div class="fila"><label>Duración (20 a 30 min)<input id="f-dur" type="number" min="20" max="30" step="5" value="${v(p.dur, cfg.dur)}"></label>
      <label>Empleado<select id="f-emp"><option value="">Sin asignar</option>${M.db.empleados.map(e => `<option value="${e.id}">${esc(e.nombre)}</option>`).join('')}</select></label>
      <label>Forma de pago prevista<select id="f-pago"><option value="">Sin definir</option>${opt(['Efectivo', 'Transferencia', 'Otro'], p.pago)}</select></label><button class="btn fijo" data-act="sugerirTarifa">Sugerir precio</button></div></details>
    <label style="margin-top:8px">Notas<textarea id="f-obs" placeholder="Observaciones o aclaraciones de este turno">${v(p.obs)}</textarea></label>
    <div class="sec">4. Día y hora</div>
    <div class="tarjeta"><div class="fila"><label>Fecha<input id="f-fsel" type="date" value="${sel ? sel.fecha : ''}"></label><label>Hora de inicio<input id="f-hsel" type="time" step="900" value="${sel ? C.aHora(sel.ini) : ''}"></label></div>
    <div class="mut" id="sel-nota">${sel && sel.rec ? 'Horario recomendado elegido. Podés cambiarlo a mano; si choca con otro turno, te aviso.' : 'Elegí uno de los horarios de arriba o escribí el tuyo.'}</div>
    <div class="acciones" style="margin-top:10px"><button class="btn" data-act="guardar" data-c="0">Guardar como pendiente</button><button class="btn p" data-act="guardar" data-c="1">Guardar y confirmar</button></div></div>`;
  };
  M.chg.dirCambio = () => {
    M.ag.coords = null; M.ag.recs = null;
    const e = M.$('#loc-est'); if (e) e.textContent = ''; const r = M.$('#recs'); if (r) r.innerHTML = ''; const m = M.$('#mapa-ag'); if (m) m.hidden = true;
    M.refrescarZonaDias();
  };
  M.acts.verMaps = () => {
    const d = Object.assign({}, leer().dir, M.ag.coords || {});
    if (!d.calle && !d.zona) return M.toast('Escribí la calle y la altura primero.', true);
    window.open(M.mapsUrl(d).replace('/dir/?api=1&destination=', '/search/?api=1&query='), '_blank', 'noopener');
  };
  M.acts.buscarDias = async () => {
    const d = leer().dir;
    if (!(d.calle && d.altura) && !d.zona && !d.barrio) return M.toast('Escribí calle y altura, o al menos la zona.', true);
    if (d.calle && d.altura && !M.ag.coords) await M.acts.localizar();
    M.refrescarZonaDias();
    if (M.ag.coords) await M.acts.buscar();
    else M.$('#recs').innerHTML = '<div class="aviso">Para ver horarios exactos hace falta ubicar la dirección (calle y altura). Mientras tanto, mirá arriba los días con clientes en la zona.</div>';
    const z = M.$('#zona-dias'); if (z && z.scrollIntoView) z.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  function leer() {
    const dir = { calle: val('f-calle'), altura: val('f-altura'), torre: val('f-torre'), piso: val('f-piso'), depto: val('f-depto'), barrio: val('f-barrio'), zona: val('f-zona'), localidad: val('f-localidad'), provincia: val('f-provincia'), ref: val('f-ref') };
    return { nombre: val('f-nombre'), tel: val('f-tel'), tipo: val('f-tipo'), empresa: val('f-empresa'), dir, inmueble: val('f-inmueble'), plaga: val('f-plaga'), servicio: val('f-servicio'), plan: val('f-plan'), dur: +val('f-dur') || M.durDefault(), valor: +val('f-valor') || 0, pago: val('f-pago'), obs: val('f-obs'), empleadoId: val('f-emp'), fecha: val('f-fecha'), fsel: val('f-fsel'), hsel: val('f-hsel') };
  }
  const dirPrev = () => { const f = leer(); return Object.assign({}, f.dir, M.ag.coords || {}); };

  // ---------- días con clientes en la misma zona ----------
  const nz = x => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  M.zonasConocidas = () => [...new Set(M.db.clientes.flatMap(c => c.dirs.map(d => d.zona)).filter(Boolean))].sort();
  M.pintarZonaDias = () => {
    const zona = val('f-zona') || ((M.ag.pre || {}).dir || {}).zona || '', nuevo = M.ag.coords;
    if (!zona && !nuevo) return '<div class="mut">Cuando pongas la zona o localices la dirección, acá te muestro qué días ya vas a estar por ahí.</div>';
    const cfg = M.db.config, hoy = M.hoy(), dias = [];
    for (let i = 0; dias.length < 14 && i < 40; i++) { const d = C.sumarDias(hoy, i); if (cfg.dias.includes(C.diaSemana(d))) dias.push(d); }
    const filas = [];
    dias.forEach(d => {
      const act = M.activosDe(d);
      const en = act.filter(t => { const dd = M.dirDe(t); if (!dd) return false; return (zona && nz(dd.zona) === nz(zona)) || (nuevo && M.tieneCoords(dd) && C.distKm(nuevo, dd) <= 3); }).sort((a, b) => a.ini - b.ini);
      if (en.length) filas.push({ d, en, total: act.length });
    });
    const tit = zona ? `zona ${esc(zona)}` : 'esta dirección';
    if (!filas.length) return `<div class="aviso">Ningún día de las próximas 2 semanas tiene clientes en ${tit}. Podés agendar en cualquier día libre.</div>`;
    return `<div class="sec">Días con clientes en ${tit}</div>` + filas.map(f => `<div class="tarjeta"><div class="cabecera-dia"><b>${M.fechaLarga(f.d)}</b><span class="mut">${f.en.length} cliente(s) en la zona · ${f.total} turno(s) en el día</span></div>
      <div class="mut">${f.en.map(t => `${C.aHora(t.ini)} ${esc((M.cliente(t.clienteId) || {}).nombre || '')}`).join(' · ')}</div>
      <div class="acciones"><button class="btn s p" data-act="diaZona" data-f="${f.d}">Ver horarios este día</button></div></div>`).join('');
  };
  M.refrescarZonaDias = () => { const b = M.$('#zona-dias'); if (b) b.innerHTML = M.pintarZonaDias(); };
  M.chg.zonaDias = () => M.refrescarZonaDias();
  M.acts.diaZona = b => {
    M.$('#f-fecha').value = b.f; M.$('#f-fsel').value = b.f;
    if (M.ag.coords) return M.acts.buscar();
    M.toast('Fecha elegida. Localizá la dirección para ver los horarios exactos.');
  };

  // ---------- teléfono repetido ----------
  M.chg.tel = s => {
    const n = digits(s.value), box = M.$('#dup');
    const c = n.length >= 6 && M.db.clientes.find(x => digits(x.tel) === n);
    if (!c || M.ag.clienteId === c.id) { box.innerHTML = ''; return; }
    box.innerHTML = `<div class="aviso">Ya existe un cliente con ese teléfono: <b>${esc(c.nombre)}</b>. <button class="btn s" data-act="usarCliente" data-id="${c.id}">Usar este cliente</button></div>`;
  };
  M.acts.usarCliente = b => {
    const c = M.cliente(b.id); if (!c) return;
    M.ag.clienteId = c.id; M.ag.coords = null;
    M.ag.pre = Object.assign({}, M.ag.pre, { nombre: c.nombre, tel: c.tel, tipo: c.tipo, empresa: c.empresa, dir: c.dirs[0] });
    const d = c.dirs[0]; if (d && M.tieneCoords(d)) M.ag.coords = { lat: d.lat, lng: d.lng, verif: d.verif };
    M.ag.fecha = val('f-fecha'); M.render(); M.toast('Cliente cargado. Revisá la dirección.');
  };
  M.chg.trasl = s => { M.db.config.trasladoManual = s.value === '' ? null : +s.value; M.guardar(); };

  // ---------- localizar ----------
  M.acts.localizar = async () => {
    const d = leer().dir, est = M.$('#loc-est');
    if (!d.calle || !d.altura) { est.textContent = 'Completá calle y altura.'; return; }
    est.textContent = 'Buscando…';
    try {
      const r = await M.localizar(d);
      if (!r) { M.ag.coords = null; est.innerHTML = '<span style="color:var(--cancelado)">No se encontró la dirección. Revisala o cargá las coordenadas a mano.</span>'; return; }
      M.ag.coords = { lat: r.lat, lng: r.lng, verif: r.verif };
      est.innerHTML = r.verif === 'verificada' ? '<span style="color:var(--verde)">Ubicación verificada.</span>' : '<span style="color:var(--pendiente)">Ubicación aproximada: no se encontró la altura exacta.</span>';
      if (M.mapaAgendar) M.mapaAgendar();
      M.refrescarZonaDias();
    } catch (e) { M.ag.coords = null; est.innerHTML = '<span style="color:var(--cancelado)">El servicio de direcciones no está disponible ahora. No se localizó nada.</span>'; }
  };
  M.acts.coordManual = () => {
    const lat = parseFloat(val('f-lat').replace(',', '.')), lng = parseFloat(val('f-lng').replace(',', '.'));
    if (isNaN(lat) || isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) { M.toast('Coordenadas inválidas.', true); return; }
    M.ag.coords = { lat, lng, verif: 'manual' }; M.$('#loc-est').innerHTML = '<span style="color:var(--verde)">Punto cargado a mano.</span>'; if (M.mapaAgendar) M.mapaAgendar();
  };

  // ---------- tarifa sugerida ----------
  M.acts.sugerirTarifa = () => {
    const f = leer(), d = f.dir; let mejor = null, pts = -1;
    M.db.tarifas.forEach(t => {
      const cond = [[t.servicio, f.servicio], [t.inmueble, f.inmueble], [t.tipoCliente, f.tipo], [t.zona, d.zona], [t.localidad, d.localidad]];
      if (cond.some(([a, b]) => a && a.toLowerCase() !== String(b || '').toLowerCase())) return;
      const p = cond.filter(([a]) => a).length; if (p > pts) { pts = p; mejor = t; }
    });
    if (!mejor) { M.toast('No hay tarifas cargadas que coincidan. Cargalas en Configuración.', true); return; }
    const precio = f.pago === 'Transferencia' && mejor.transferencia ? mejor.transferencia : mejor.efectivo;
    M.$('#f-valor').value = precio; M.toast('Precio sugerido: ' + M.money(precio) + '. Podés cambiarlo.');
  };

  // ---------- búsqueda de horarios ----------
  M.pintarRecs = () => {
    const r = M.ag.recs; if (!r) return '';
    let h = '';
    if (!r.lista.length) h += '<div class="aviso mal">No hay una alternativa viable en los próximos días con los horarios y traslados actuales.</div>';
    r.lista.forEach((x, i) => {
      const fuente = x.fuente === 'manual' ? '<span class="tag demo">traslado estimado a mano</span>' : x.fuente === 'ruta' ? '<span class="tag">ruta calculada</span>' : '<span class="tag">sin traslado (día libre)</span>';
      h += `<div class="rec ${i === 0 ? 'mejor' : ''} ${M.ag.sel && M.ag.sel.recIdx === i ? 'sel' : ''}" data-act="selRec" data-i="${i}">
        <div class="cabecera-dia"><span class="h">${C.aHora(x.T)} HS</span><span>${i === 0 ? '<b style="color:var(--verde)">MEJOR OPCIÓN</b> · ' : ''}${M.fechaLarga(x.fecha)}</span></div>
        <div class="mut">${x.prevNombre ? 'Después de ' + esc(x.prevNombre) : 'Primer servicio del día'}${x.nextNombre ? ' · antes de ' + esc(x.nextNombre) : ''} · ${x.cerca} servicio(s) cerca ese día</div>
        <div>Traslado ${x.tPrev != null && (x.prevNombre || x.usaInicio) ? x.tPrev + ' min' : '—'}${x.dist != null ? ' · ' + x.dist.toFixed(1) + ' km' + (x.distTipo === 'recta' ? ' (en línea recta)' : '') : ''} ${fuente}</div>
        ${x.valid.length > 1 ? `<div class="mut">Otros horarios en ese hueco: ${x.valid.slice(1, 6).map(t => `<button class="btn s" data-act="selRec" data-i="${i}" data-t="${t}">${C.aHora(t)}</button>`).join(' ')}</div>` : ''}</div>`;
    });
    if (r.sinCalc.length) h += `<div class="aviso">No pude calcular el traslado para: ${r.sinCalc.map(f => M.fechaCorta(f)).join(', ')}. Cargá un traslado manual de respaldo para ver horarios en esos días.</div>`;
    if (r.sinCoords) h += '<div class="aviso">La dirección no está localizada: no se pueden calcular recorridos. Localizala o cargá el horario a mano.</div>';
    return h;
  };
  M.acts.buscar = async () => {
    const f = leer(), box = M.$('#recs'); M.ag.fecha = f.fecha;
    if (!M.ag.coords) { M.ag.recs = { lista: [], sinCalc: [], sinCoords: true }; box.innerHTML = M.pintarRecs(); return; }
    box.innerHTML = '<div class="mut">Calculando rutas y horarios…</div>';
    const cfg = M.db.config, dias = [], desde = f.fecha && f.fecha >= M.hoy() ? f.fecha : M.hoy();
    for (let i = 0; dias.length < 14 && i < 90; i++) { const d = C.sumarDias(desde, i); if (cfg.dias.includes(C.diaSemana(d))) dias.push(d); }
    const lista = [], sinCalc = [], nuevo = M.ag.coords, usaInicio = M.tieneInicio();
    for (const d of dias) {
      const act = M.activosDe(d), puntos = M.puntosDe(act, nuevo, usaInicio), mat = await M.matriz(puntos), trasl = M.armarTrasl(puntos, mat);
      const gaps = C.candidatosDia({ activos: act.map(t => ({ id: t.id, ini: t.ini, dur: t.dur })), dur: f.dur, jornada: M.jornada(), bloqueos: M.bloqueos(), trasl, usaInicio });
      if (gaps.some(g => g.sinTraslado) && !gaps.some(g => g.valid.length)) { sinCalc.push(d); continue; }
      const nombre = id => { const t = act.find(x => x.id === id), c = t && M.cliente(t.clienteId); return c ? c.nombre : null; };
      gaps.filter(g => g.valid.length).forEach(g => {
        const ref = g.prevId || g.nextId, refT = act.find(x => x.id === ref), refD = refT && M.dirDe(refT);
        let dist = refT ? trasl.dist(ref, 'nuevo') : null, distTipo = 'ruta';
        if (dist == null && refD && M.tieneCoords(refD)) { dist = C.distKm(nuevo, refD); distTipo = 'recta'; }
        const cerca = act.filter(t => { const dd = M.dirDe(t); return M.tieneCoords(dd) && C.distKm(nuevo, dd) <= 3; }).length;
        lista.push({ fecha: d, T: g.valid[0], valid: g.valid, prevNombre: nombre(g.prevId), nextNombre: nombre(g.nextId), tPrev: g.tPrev, usaInicio, detour: g.detour, dist, distTipo, cerca, fuente: trasl.uso.manual ? 'manual' : trasl.uso.ruta ? 'ruta' : 'ninguno' });
      });
    }
    lista.sort((a, b) => (a.detour == null ? 1e6 : a.detour) - (b.detour == null ? 1e6 : b.detour) || a.fecha.localeCompare(b.fecha) || a.T - b.T);
    M.ag.recs = { lista: lista.slice(0, 6), sinCalc, sinCoords: false }; M.ag.sel = null;
    box.innerHTML = M.pintarRecs();
  };
  M.acts.selRec = b => {
    const x = M.ag.recs.lista[+b.i], T = b.t ? +b.t : x.T;
    M.ag.sel = { fecha: x.fecha, ini: T, rec: true, recIdx: +b.i };
    M.$('#f-fsel').value = x.fecha; M.$('#f-hsel').value = C.aHora(T);
    M.$('#recs').innerHTML = M.pintarRecs(); M.$('#sel-nota').textContent = 'Horario recomendado elegido. Podés cambiarlo a mano; si choca con otro turno, te aviso.';
  };

  // ---------- guardar ----------
  const hayDir = d => !!(d.calle || d.altura || d.zona || d.barrio || d.ref);
  function asegurarDir(c, f) {
    if (!hayDir(f.dir)) return c.dirs[0] || null;
    const igual = d => ['calle', 'altura', 'torre', 'piso', 'depto', 'localidad'].every(k => String(d[k] || '').toLowerCase() === String(f.dir[k] || '').toLowerCase());
    let dir = c.dirs.find(igual);
    if (!dir) { dir = Object.assign({ id: M.uid() }, f.dir); c.dirs.push(dir); }
    if (M.ag.coords) { dir.lat = M.ag.coords.lat; dir.lng = M.ag.coords.lng; dir.verif = M.ag.coords.verif; }
    return dir;
  }
  M.acts.guardarCliente = async () => {
    const f = leer(); if (!f.nombre) return M.toast('Escribí al menos el nombre.', true);
    let c = M.ag.clienteId ? M.cliente(M.ag.clienteId) : null;
    if (!c) { const ex = digits(f.tel).length >= 6 && M.db.clientes.find(x => digits(x.tel) === digits(f.tel)); if (ex) { if (!(await M.confirmar(`Ya existe un cliente con ese teléfono: <b>${esc(ex.nombre)}</b>. ¿Usar ese cliente?`, 'Usar ese cliente'))) return; c = ex; } }
    if (!c) { c = { id: M.uid(), nombre: f.nombre, tipo: f.tipo, tel: f.tel, tel2: '', email: '', empresa: f.empresa, contacto: '', obs: '', dirs: [], creado: new Date().toISOString() }; M.db.clientes.push(c); }
    asegurarDir(c, f); M.log('Cliente guardado sin turno', c.nombre); M.guardar();
    M.ag = { coords: null, sel: null, clienteId: null, recs: null, pre: null }; M.toast('Cliente guardado. Completá lo que falte desde su ficha.'); M.ir('clientes'); M.acts.ficha({ id: c.id });
  };
  M.acts.guardar = b => M.guardarTurno(leer(), b.c === '1');
  M.guardarTurno = async (f, confirmar) => {
    const err = m => { M.toast(m, true); };
    if (!f.nombre) return err('Falta el nombre del cliente.');
    if (!f.fsel || !f.hsel) return err('Elegí fecha y hora del turno.');
    if (f.dur < 20 || f.dur > 30) return err('La duración debe estar entre 20 y 30 minutos.');
    const ini = C.aMin(f.hsel);
    // Si todavía no se ubicó en el mapa, se intenta ahora mismo antes de avisar.
    if (!M.ag.coords && f.dir.calle && f.dir.altura) { M.toast('Ubicando la dirección en el mapa…'); try { const loc = await M.localizar(f.dir); if (loc) M.ag.coords = { lat: loc.lat, lng: loc.lng, verif: loc.verif }; } catch (e) { } }
    if (!M.ag.coords && (f.dir.calle || f.dir.zona || f.dir.barrio) && !(await M.confirmar('No pude ubicar esta dirección en el mapa' + (f.dir.calle ? ` (<b>${esc(M.dirBusqueda(f.dir))}</b>)` : '') + '. Puede ser que esté mal escrita (calle, altura o ciudad), que el servicio de mapas no responda ahora, o que falte la altura. El turno se guarda igual, pero sin ubicación: no cuenta el traslado y no aparece en el mapa. Podés corregir la dirección después en la ficha del cliente. ¿Guardar igual?', 'Guardar igual'))) return;
    let c = M.ag.clienteId ? M.cliente(M.ag.clienteId) : null;
    if (!c) { const ex = digits(f.tel).length >= 6 && M.db.clientes.find(x => digits(x.tel) === digits(f.tel)); if (ex) { if (!(await M.confirmar(`Ya existe un cliente con ese teléfono: <b>${esc(ex.nombre)}</b>. ¿Usar ese cliente?`, 'Usar ese cliente'))) return; c = ex; } }
    // conflictos
    const act = M.activosDe(f.fsel), nuevoPt = M.ag.coords, puntos = M.puntosDe(act, nuevoPt, false), mat = nuevoPt ? await M.matriz(puntos) : null, trasl = M.armarTrasl(puntos, mat);
    const dupl = c && act.find(t => t.clienteId === c.id && t.ini === ini);
    if (dupl) return err('Este cliente ya tiene un turno a esa misma hora. No se duplica.');
    const conf = C.conflictos({ activos: act.map(t => ({ id: t.id, ini: t.ini, dur: t.dur })), ini, dur: f.dur, trasl });
    if (conf.length) {
      const txt = conf.map(k => { const t = act.find(x => x.id === k.con), cl = M.cliente(t.clienteId); return k.tipo === 'superposicion' ? `se superpone con ${esc(cl ? cl.nombre : '')} (${C.aHora(t.ini)})` : `no alcanza el traslado con ${esc(cl ? cl.nombre : '')} (faltan ${k.falta} min)`; }).join('; ');
      if (!(await M.confirmar(`<b>Conflicto de horario:</b> ${txt}. ¿Guardar igual?`, 'Guardar igual'))) return;
    }
    if (!c) { c = { id: M.uid(), nombre: f.nombre, tipo: f.tipo, tel: f.tel, tel2: '', email: '', empresa: f.empresa, contacto: '', obs: '', dirs: [], creado: new Date().toISOString() }; M.db.clientes.push(c); }
    const dir = asegurarDir(c, f);
    const quien = M.quien(), ahora = new Date().toISOString();
    const t = { id: M.uid(), clienteId: c.id, dirId: dir ? dir.id : null, fecha: f.fsel, ini, dur: f.dur, plaga: f.plaga, servicio: f.servicio, inmueble: f.inmueble, plan: f.plan, obs: f.obs, valor: f.valor, pagoPrevisto: f.pago, estado: confirmar ? 'confirmado' : 'pendiente', empleadoId: f.empleadoId, creado: { por: quien, cuando: ahora }, historial: [{ cuando: ahora, por: quien, cambio: 'Turno creado como ' + (confirmar ? 'confirmado' : 'pendiente') }] };
    M.db.turnos.push(t); M.log('Turno creado', `${c.nombre} ${t.fecha} ${C.aHora(t.ini)}`); M.guardar();
    M.ag = { coords: null, sel: null, clienteId: null, recs: null, pre: null }; M.est.fecha = t.fecha; M.est.modo = 'dia';
    M.toast('Turno guardado' + (confirmar ? ' y confirmado.' : ' como pendiente.')); M.ir('agenda');
  };

  // ---------- acciones sobre turnos ----------
  const turno = id => M.db.turnos.find(t => t.id === id);
  const hist = (t, txt) => { (t.historial = t.historial || []).push({ cuando: new Date().toISOString(), por: M.quien(), cambio: txt }); };

  // Marca el servicio como realizado y registra el cobro solo (por el saldo del valor cargado). Lo hace una persona al tocar el botón: la app nunca lo marca sola.
  function marcarRealizado(t, nota) {
    const antes = t.estado; t.estado = 'realizado'; t.finalizado = new Date().toISOString();
    const saldo = M.saldo(t); let msg = 'Marcado como realizado.';
    if (saldo > 0) {
      const medio = ['Efectivo', 'Transferencia', 'Otro'].includes(t.pagoPrevisto) ? t.pagoPrevisto : 'Efectivo';
      M.db.cobros.push({ id: M.uid(), turnoId: t.id, clienteId: t.clienteId, monto: saldo, medio, fecha: M.hoy(), obs: 'Cobro automático al marcar realizado', auto: true, por: M.quien(), cuando: new Date().toISOString(), demo: t.demo });
      msg = `Realizado y cobrado: ${M.money(saldo)} (${medio}).`;
    } else if (!(t.valor > 0)) msg = 'Realizado. No tiene valor cargado, así que no se registró ningún cobro.';
    const c = M.cliente(t.clienteId);
    if (nota) { // la nota queda en el servicio y también en las notas de la ficha del cliente
      t.notaServicio = nota;
      if (c) { t.notaId = M.uid(); (c.notas = c.notas || []).push({ id: t.notaId, texto: `Servicio del ${M.fechaCorta(t.fecha)}: ${nota}`, cuando: new Date().toISOString(), por: M.quien() }); }
    }
    hist(t, `Estado: ${M.ESTADOS[antes]} → Realizado` + (saldo > 0 ? ' (cobro automático)' : '') + (nota ? ' · con nota' : '')); M.log('Servicio realizado', `${(c || {}).nombre}: ${antes} → realizado`);
    M.guardar(); M.render(); M.toast(msg);
  }
  M.acts.cobrado = b => {
    const t = turno(b.id); if (!t || t.estado === 'realizado') return;
    const s = M.saldo(t), c = M.cliente(t.clienteId) || {};
    const txt = s > 0 ? `Marcar a <b>${esc(c.nombre)}</b> como realizado y cobrado <b>${M.money(s)}</b>.` : `Marcar a <b>${esc(c.nombre)}</b> como realizado. (No tiene valor cargado: no se registra cobro.)`;
    M.abrir(`<h3>Servicio realizado</h3><p>${txt}</p>
      <label>Notas del servicio (opcional)<textarea id="cb-nota" placeholder="Aclaraciones u observaciones sobre lo que se hizo" style="min-height:110px"></textarea></label>
      <div class="fila" style="margin-top:12px"><button class="btn fijo" data-act="cerrar">Volver</button><button class="btn p fijo" data-act="cobradoOk" data-id="${t.id}">Sí, cobrado</button></div>`);
  };
  // Deshace un "realizado" (por ejemplo, si se tocó por error o para probar): vuelve a Por hacer y anula el cobro automático. El cobro anulado queda en el historial.
  M.acts.deshacer = async b => {
    const t = turno(b.id); if (!t || t.estado !== 'realizado') return;
    if (!(await M.confirmar('¿Volver este servicio a <b>Por hacer</b>? Se anula el cobro que se registró solo y se saca la nota del servicio.', 'Sí, deshacer'))) return;
    M.db.cobros.filter(c => c.turnoId === t.id && c.auto && !c.anulado).forEach(c => { c.anulado = { motivo: 'Se deshizo el realizado', por: M.quien(), cuando: new Date().toISOString() }; });
    const c = M.cliente(t.clienteId); if (c && t.notaId) c.notas = (c.notas || []).filter(n => n.id !== t.notaId);
    t.estado = 'pendiente'; t.finalizado = null; t.notaServicio = ''; t.notaId = null;
    hist(t, 'Realizado deshecho: vuelve a pendiente'); M.log('Realizado deshecho', (c || {}).nombre); M.guardar(); M.est.lista = 'faltan'; M.render(); M.toast('Listo: volvió a Por hacer.');
  };
  M.acts.cobradoOk = b => {
    const t = turno(b.id); if (!t || t.estado === 'realizado') return M.cerrar();
    const nota = ((M.$('#cb-nota') || {}).value || '').trim(); M.cerrar(); marcarRealizado(t, nota);
  };
  M.chg.estado = s => {
    const t = turno(s.dataset.id); if (!t) return; M.cerrar();
    if (s.value === 'cancelado') { s.value = t.estado; return M.acts.cancelar({ id: t.id }); }
    if (s.value === 'realizado' && t.estado !== 'realizado') return marcarRealizado(t);
    const antes = t.estado; t.estado = s.value;
    hist(t, `Estado: ${M.ESTADOS[antes]} → ${M.ESTADOS[s.value]}`); M.log('Estado de turno', `${M.cliente(t.clienteId).nombre}: ${antes} → ${s.value}`);
    M.guardar(); M.render(); M.toast('Estado actualizado: ' + M.ESTADOS[s.value]);
  };
  M.acts.cancelar = b => M.abrir(`<h3>Cancelar servicio</h3><form data-form="cancelar"><input type="hidden" name="id" value="${b.id}"><label>Motivo (opcional)<input name="motivo"></label><p class="mut">El horario se libera y el registro queda en el historial del cliente.</p><div class="fila"><button type="button" class="btn fijo" data-act="cerrar">Volver</button><button class="btn r fijo">Cancelar servicio</button></div></form>`);
  M.forms.cancelar = fd => {
    const t = turno(fd.get('id')); t.estado = 'cancelado'; t.cancel = { motivo: fd.get('motivo'), por: M.quien(), cuando: new Date().toISOString() };
    hist(t, 'Cancelado' + (fd.get('motivo') ? ': ' + fd.get('motivo') : '')); M.log('Turno cancelado', M.cliente(t.clienteId).nombre + ' ' + t.fecha); M.guardar(); M.cerrar(); M.render(); M.toast('Servicio cancelado. Horario liberado.');
  };
  M.acts.repro = b => { const t = turno(b.id); M.abrir(`<h3>Reprogramar</h3><form data-form="repro"><input type="hidden" name="id" value="${t.id}"><div class="fila"><label>Nueva fecha<input type="date" name="fecha" min="${M.hoy()}" required></label><label>Nueva hora<input type="time" name="hora" step="900" required></label></div><p class="mut">El turno anterior queda en el historial y se crea uno nuevo vinculado. Para ver horarios recomendados, usá “Agendar cliente” con el cliente existente.</p><div class="fila"><button type="button" class="btn fijo" data-act="cerrar">Volver</button><button class="btn p fijo">Reprogramar</button></div></form>`); };
  M.forms.repro = async fd => {
    const t = turno(fd.get('id')), fecha = fd.get('fecha'), ini = C.aMin(fd.get('hora'));
    const conf = C.conflictos({ activos: M.activosCore(fecha, t.id), ini, dur: t.dur, trasl: () => null });
    if (conf.length && !(await M.confirmar('El nuevo horario se superpone con otro turno. ¿Reprogramar igual?', 'Reprogramar igual'))) return;
    const n = Object.assign({}, t, { id: M.uid(), fecha, ini, estado: 'pendiente', finalizado: null, cancel: null, reprogramadoDe: t.id, reprogramadoA: null, creado: { por: M.quien(), cuando: new Date().toISOString() }, historial: [] });
    hist(n, `Reprogramado desde ${t.fecha} ${C.aHora(t.ini)}`); t.estado = 'reprogramar'; t.reprogramadoA = n.id; hist(t, `Reprogramado para ${fecha} ${C.aHora(ini)}`);
    M.db.turnos.push(n); M.log('Turno reprogramado', M.cliente(t.clienteId).nombre); M.guardar(); M.cerrar(); M.est.fecha = fecha; M.render(); M.toast('Turno reprogramado. El anterior queda en el historial.');
  };
  M.acts.editar = b => {
    const t = turno(b.id), o = (a, s) => a.map(x => `<option ${x === s ? 'selected' : ''}>${x}</option>`).join('');
    M.abrir(`<h3>Editar turno</h3><form data-form="editar"><input type="hidden" name="id" value="${t.id}">
      <div class="fila"><label>Fecha<input type="date" name="fecha" value="${t.fecha}" required></label><label>Hora<input type="time" step="900" name="hora" value="${C.aHora(t.ini)}" required></label><label>Duración (min)<input type="number" name="dur" min="20" max="30" value="${t.dur}"></label></div>
      <div class="fila"><label>Plaga<input name="plaga" value="${esc(t.plaga)}"></label><label>Servicio<select name="servicio">${o(['Fumigación', 'Desinfección', 'Desratización', 'Otro'], t.servicio)}</select></label></div>
      <div class="fila"><label>Plan<select name="plan">${o(['Servicio único', 'Mensual', 'Semanal', 'Quincenal', 'Personalizado'], t.plan || 'Servicio único')}</select></label>${M.puede('finanzas') ? `<label>Valor ($)<input type="number" name="valor" value="${t.valor || 0}"></label>` : ''}</div>
      <label>Empleado<select name="emp"><option value="">Sin asignar</option>${M.db.empleados.map(e => `<option value="${e.id}" ${e.id === t.empleadoId ? 'selected' : ''}>${esc(e.nombre)}</option>`).join('')}</select></label>
      <label>Observaciones del turno<textarea name="obs">${esc(t.obs)}</textarea></label>
      <div class="fila"><button type="button" class="btn fijo" data-act="cerrar">Volver</button><button class="btn p fijo">Guardar cambios</button></div></form>`);
  };
  M.forms.editar = async fd => {
    const t = turno(fd.get('id')), fecha = fd.get('fecha'), ini = C.aMin(fd.get('hora')), dur = +fd.get('dur') || t.dur;
    if (dur < 20 || dur > 30) return M.toast('La duración debe estar entre 20 y 30 minutos.', true);
    if (C.ocupa(t) && C.conflictos({ activos: M.activosCore(fecha, t.id), ini, dur, trasl: () => null }).length && !(await M.confirmar('El horario se superpone con otro turno. ¿Guardar igual?', 'Guardar igual'))) return;
    const cambios = []; if (t.fecha !== fecha || t.ini !== ini) cambios.push(`horario ${t.fecha} ${C.aHora(t.ini)} → ${fecha} ${C.aHora(ini)}`);
    Object.assign(t, { fecha, ini, dur, plaga: fd.get('plaga'), servicio: fd.get('servicio'), obs: fd.get('obs'), plan: fd.get('plan') || t.plan, empleadoId: fd.get('emp') });
    if (fd.has('valor')) t.valor = +fd.get('valor') || 0;
    hist(t, 'Editado' + (cambios.length ? ': ' + cambios.join(', ') : '')); M.log('Turno editado', M.cliente(t.clienteId).nombre); M.guardar(); M.cerrar(); M.render(); M.toast('Cambios guardados.');
  };
  M.acts.wa = b => {
    const t = turno(b.id), c = M.cliente(t.clienteId);
    M.abrir(`<h3>WhatsApp a ${esc(c.nombre)}</h3><p class="mut">Se abre WhatsApp con el mensaje preparado. Vos lo enviás: la app no manda nada sola.</p><div class="acciones">${Object.keys(M.NOMBRES_PLANTILLA).map(k => `<a class="btn" target="_blank" rel="noopener" href="${esc(M.waUrl(c.tel, M.mensaje(k, t)))}">${M.NOMBRES_PLANTILLA[k]}</a>`).join('')}</div><div class="fila" style="margin-top:12px"><button class="btn fijo" data-act="cerrar">Cerrar</button></div>`);
  };
})();
