// MOBAL — pantalla de inicio: la lupa. Se escribe la dirección que dice el cliente y se ven los días y horarios disponibles en esa zona.
(function () {
  const M = window.M, C = M.C, esc = M.esc, I = window.Imp;
  const nz = x => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  M.bq = M.bq || { texto: '', dir: null, coords: null, zona: '', dias: null, estado: '', verif: '' };

  const LUPA = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>';

  M.vistas.buscar = () => `<h2>Buscar turno</h2>
    <div class="lupa"><input id="b-txt" placeholder="Dirección o zona que dice el cliente" value="${esc(M.bq.texto)}" enterkeyhint="search" autocomplete="off"><button class="btn p" data-act="bBuscar" aria-label="Buscar">${LUPA}</button></div>
    <div class="mut" style="margin-top:6px">Ej: <i>Alvear 1234</i> · <i>Córdoba 2500, Funes</i> · <i>zona sur</i></div>
    <div id="b-res">${M.bq.dias ? pintar() : ''}</div>`;
  M.post.buscar = () => {
    const i = M.$('#b-txt'); if (!i) return;
    i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); M.acts.bBuscar(); } });
    if (!M.bq.dias) i.focus();
    if (M.bq.dias && M.bq.coords) mapa();
  };

  // ---- interpreta lo que escribió ----
  function interpretar(txt) {
    const cfg = M.db.config, partes = txt.split(','), P = I.parseDireccion(partes[0].trim());
    const loc = (partes[1] || '').trim() || cfg.localidades[0];
    if (P.altura) return { tipo: 'dir', dir: { calle: P.calle, altura: P.altura, torre: P.torre, piso: P.piso, depto: P.depto, ref: P.ref, barrio: '', zona: '', localidad: loc, provincia: cfg.provincia } };
    const q = nz(txt.replace(/^zona\s+/i, '')), z = M.zonasConocidas().find(x => nz(x) === q) || M.zonasConocidas().find(x => nz(x).includes(q) && q.length >= 3);
    if (z) return { tipo: 'zona', zona: z };
    return { tipo: 'dir', dir: { calle: P.calle, altura: '', torre: '', piso: '', depto: '', ref: '', barrio: '', zona: '', localidad: loc, provincia: cfg.provincia } };
  }

  // ---- la búsqueda ----
  M.acts.bBuscar = async () => {
    const txt = (M.$('#b-txt').value || '').trim(), box = M.$('#b-res');
    if (!txt) return M.toast('Escribí una dirección o una zona.', true);
    M.bq = { texto: txt, dir: null, coords: null, zona: '', dias: null, estado: '', verif: '' };
    box.innerHTML = '<div class="mut" style="margin-top:12px">Buscando…</div>';
    const r = interpretar(txt);
    if (r.tipo === 'zona') M.bq.zona = r.zona;
    else {
      M.bq.dir = r.dir;
      try {
        const loc = await M.localizar(r.dir);
        if (loc) { M.bq.coords = { lat: loc.lat, lng: loc.lng }; M.bq.verif = loc.verif; const zp = M.zonaProbable(M.bq.coords); M.bq.zona = zp ? zp.z.zona : ''; }
        else M.bq.estado = 'No encontré esa dirección en el mapa. Revisá cómo está escrita o probá con la zona (ej: "zona sur").';
      } catch (e) { M.bq.estado = 'El servicio de direcciones no responde ahora. Probá de nuevo en un rato, o buscá por zona.'; }
    }
    if (M.bq.coords || M.bq.zona) { box.innerHTML = '<div class="mut" style="margin-top:12px">Calculando horarios disponibles…</div>'; M.bq.dias = await calcular(); }
    else M.bq.dias = [];
    box.innerHTML = pintar(); if (M.bq.coords) mapa();
  };

  const diasLaborables = n => { const cfg = M.db.config, out = []; const desde = C.fechaInicial(); for (let i = 0; out.length < n && i < 60; i++) { const d = C.sumarDias(desde, i); if (cfg.dias.includes(C.diaSemana(d))) out.push(d); } return out; };
  async function calcular() {
    const nuevo = M.bq.coords, zona = M.bq.zona, dur = M.durDefault(), usaInicio = M.tieneInicio();
    return Promise.all(diasLaborables(14).map(async d => {
      const act = M.activosDe(d).sort((a, b) => a.ini - b.ini);
      const cerca = act.filter(t => { const dd = M.dirDe(t); if (!dd) return false; return (zona && nz(dd.zona) === nz(zona)) || (nuevo && M.tieneCoords(dd) && C.distKm(nuevo, dd) <= 3); });
      let horarios = null, sinCalc = false;
      if (nuevo) {
        const puntos = M.puntosDe(act, nuevo, usaInicio), mat = await M.matriz(puntos), trasl = M.armarTrasl(puntos, mat);
        const gaps = C.candidatosDia({ activos: act.map(t => ({ id: t.id, ini: t.ini, dur: t.dur })), dur, jornada: M.jornada(), bloqueos: M.bloqueos(), trasl, usaInicio });
        const set = new Set(); gaps.forEach(g => g.valid.forEach(T => set.add(T)));
        horarios = [...set].sort((a, b) => a - b);
        sinCalc = gaps.some(g => g.sinTraslado) && !horarios.length;
      }
      return { fecha: d, cerca, total: act.length, horarios, sinCalc };
    }));
  }

  // ---- resultados ----
  const chips = (d, lim) => {
    let h = d.horarios; if (!h.length) return '<span class="mut">Sin lugar este día</span>';
    const fino = h.filter(T => T % 30 === 0); if (fino.length >= 3) h = fino;
    const ver = h.slice(0, lim);
    return ver.map(T => `<button class="chip" data-act="bReservar" data-f="${d.fecha}" data-t="${T}">${C.aHora(T)}</button>`).join('') + (h.length > lim ? `<button class="chip mas" data-act="bMasHoras" data-f="${d.fecha}">+${h.length - lim}</button>` : '');
  };
  const cardDia = d => `<div class="tarjeta dia"><div class="cabecera-dia"><b>${M.fechaLarga(d.fecha)}</b><span class="mut">${d.total} turno(s)</span></div>
    ${d.cerca.length ? `<div class="mut">Ya vas por ahí: ${d.cerca.map(t => `${C.aHora(t.ini)} ${esc((M.cliente(t.clienteId) || {}).nombre || '')}`).join(' · ')}</div>` : '<div class="mut">Día sin clientes en la zona</div>'}
    <div class="chips">${d.horarios ? (d.sinCalc ? '<span class="mut">No pude calcular el traslado este día.</span>' : chips(d, 8)) : '<span class="mut">Escribí la dirección completa (calle y altura) para ver los horarios.</span>'}</div></div>`;
  function pintar() {
    const q = M.bq, ds = q.dias || [];
    const titulo = q.dir && q.dir.calle ? esc(`${q.dir.calle} ${q.dir.altura || ''}`.trim() + (q.dir.localidad ? ', ' + q.dir.localidad : '')) : '';
    let h = `<div class="resumen"><div><b>${titulo || 'Zona ' + esc(q.zona)}</b>${q.zona && titulo ? ` · <span style="color:var(--verde)">Zona ${esc(q.zona)}</span>` : ''}</div>
      ${q.coords ? `<div class="mut">${q.verif === 'verificada' ? 'Dirección ubicada en el mapa.' : 'Ubicación aproximada (no encontré la altura exacta).'} ${q.zona ? '' : 'Todavía no tengo zonas calculadas cerca de este punto.'}</div>` : ''}
      ${q.estado ? `<div class="aviso">${esc(q.estado)}</div>` : ''}
      ${q.dir ? `<div class="acciones" style="margin-top:6px"><a class="btn s" target="_blank" rel="noopener" href="${esc(M.mapsUrl(Object.assign({}, q.dir, q.coords ? { lat: q.coords.lat, lng: q.coords.lng, verif: q.verif === 'verificada' ? 'verificada' : '' } : {})).replace('/dir/?api=1&destination=', '/search/?api=1&query='))}">Ver en Google Maps</a></div>` : ''}</div>`;
    if (q.coords) h += '<div id="b-mapa" class="mapa" hidden></div>';
    if (!ds.length) return h;
    const zona = ds.filter(d => d.cerca.length), otros = ds.filter(d => !zona.includes(d) && (d.horarios == null || d.horarios.length));
    h += `<div class="sec">Días con clientes en la zona</div>` + (zona.length ? zona.map(cardDia).join('') : '<div class="aviso">Ningún día de las próximas 2 semanas tiene clientes en esa zona. Podés elegir uno de los días libres de abajo.</div>');
    if (otros.length) h += `<details ${zona.length ? '' : 'open'}><summary class="sec">Otros días con lugar (${otros.length})</summary>${otros.map(cardDia).join('')}</details>`;
    return h;
  }
  function mapa() {
    const q = M.bq; if (!q.coords || !M.$('#b-mapa')) return;
    const pins = []; let n = 1;
    (q.dias || []).forEach(d => d.cerca.forEach(t => { const dd = M.dirDe(t); if (M.tieneCoords(dd)) pins.push({ lat: dd.lat, lng: dd.lng, n: n++, estado: t.estado, txt: `${M.fechaCorta(d.fecha)} ${C.aHora(t.ini)} ${esc((M.cliente(t.clienteId) || {}).nombre || '')}` }); }));
    M.dibujarMapa('b-mapa', { pins, nuevo: q.coords, zonas: true });
  }
  M.acts.bMasHoras = b => {
    const d = (M.bq.dias || []).find(x => x.fecha === b.f); if (!d) return;
    M.abrir(`<h3>${M.fechaLarga(d.fecha)}</h3><div class="mut">Horarios con lugar, tocá uno para agendar.</div><div class="chips">${d.horarios.map(T => `<button class="chip" data-act="bReservar" data-f="${d.fecha}" data-t="${T}">${C.aHora(T)}</button>`).join('')}</div><div class="fila" style="margin-top:12px"><button class="btn fijo" data-act="cerrar">Cerrar</button></div>`);
  };

  // ---- agendar rápido ----
  M.acts.bReservar = b => {
    const d = M.bq.dir || {}, dir = d.calle ? `${d.calle} ${d.altura || ''}`.trim() : `Zona ${M.bq.zona}`;
    M.abrir(`<h3>${M.fechaLarga(b.f)} · ${C.aHora(+b.t)} HS</h3><div class="mut">${esc(dir)}${M.bq.zona ? ' · Zona ' + esc(M.bq.zona) : ''}</div>
      <input type="hidden" id="r-f" value="${b.f}"><input type="hidden" id="r-t" value="${C.aHora(+b.t)}">
      <label style="margin-top:10px">Nombre y apellido<input id="r-nombre" autocomplete="off"></label>
      <div class="fila"><label>Teléfono<input id="r-tel" type="tel" inputmode="tel"></label><label>Plaga<input id="r-plaga" list="plagas2"></label><datalist id="plagas2"><option>Cucarachas<option>Roedores<option>Hormigas<option>Pulgas<option>Garrapatas<option>Mosquitos<option>Arañas</datalist></div>
      <label>Valor ($)<input id="r-valor" type="number" min="0" inputmode="numeric"></label>
      <div class="fila" style="margin-top:12px"><button class="btn fijo" data-act="cerrar">Volver</button><button class="btn fijo" data-act="bGuardar" data-c="0">Guardar pendiente</button><button class="btn p fijo" data-act="bGuardar" data-c="1">Guardar y confirmar</button></div>`);
  };
  M.acts.bGuardar = async b => {
    const g = id => (M.$('#' + id).value || '').trim(), cfg = M.db.config, d = M.bq.dir || {};
    if (!g('r-nombre')) return M.toast('Falta el nombre.', true);
    const f = { nombre: g('r-nombre'), tel: g('r-tel'), tipo: 'Particular', empresa: '', inmueble: '', plaga: g('r-plaga'), servicio: 'Fumigación', plan: 'Servicio único', dur: M.durDefault(), valor: +g('r-valor') || 0, pago: '', obs: '', empleadoId: '', fsel: g('r-f'), hsel: g('r-t'),
      dir: { calle: d.calle || '', altura: d.altura || '', torre: d.torre || '', piso: d.piso || '', depto: d.depto || '', barrio: '', zona: M.bq.zona || '', localidad: d.localidad || cfg.localidades[0], provincia: d.provincia || cfg.provincia, ref: d.ref || '' } };
    M.ag = { coords: M.bq.coords ? Object.assign({}, M.bq.coords, { verif: M.bq.verif || 'aproximada' }) : null, sel: null, clienteId: null, recs: null, pre: null };
    M.cerrar(); await M.guardarTurno(f, b.c === '1');
  };
})();
