// MOBAL — pantalla de inicio: la lupa. Se escribe la dirección que dice el cliente y se ven los días y horarios disponibles en esa zona.
(function () {
  const M = window.M, C = M.C, esc = M.esc, I = window.Imp;
  const nz = x => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  M.bqLoc = M.bqLoc || (function () { try { return localStorage.getItem('mobal-ciudad') || ''; } catch (e) { return ''; } })();
  M.bqRango = M.bqRango || 14; // días que mira la búsqueda
  M.bq = M.bq || { texto: '', dir: null, coords: null, zona: '', dias: null, estado: '', verif: '' };

  const LUPA = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>';

  M.vistas.buscar = () => {
    const hoy = M.hoy(), n = M.db.turnos.filter(t => t.fecha === hoy && C.ocupa(t) && t.estado !== 'realizado').length;
    return `<div class="hoy"><div class="mut">Hoy</div><div class="fecha-grande">${M.fechaLarga(hoy)}</div><div class="mut">${n} servicio(s) por hacer · <a href="#agenda">Ver la agenda</a></div></div>
      <a class="btn s" href="#agendar" style="margin:8px 0;display:inline-block">+ Agendar un turno a mano</a>
    <label class="ciudad">Ciudad<input id="b-loc" list="b-locs" value="${esc(M.bqLoc || M.db.config.localidades[0])}" autocomplete="off"></label><datalist id="b-locs">${ciudades().map(c => `<option>${esc(c)}</option>`).join('')}</datalist>
    <div class="lupa"><input id="b-txt" placeholder="Dirección o zona que dice el cliente" value="${esc(M.bq.texto)}" enterkeyhint="search" autocomplete="off"><button class="btn p" data-act="bBuscar" aria-label="Buscar">${LUPA}</button></div>
    <div class="tabs rango">${[[1, C.fechaInicial() === M.hoy() ? 'Hoy' : 'Mañana'], [7, 'Semana'], [14, '2 semanas'], [30, 'Mes']].map(r => `<button class="${M.bqRango === r[0] ? 'act' : ''}" data-act="bRango" data-n="${r[0]}">${r[1]}</button>`).join('')}</div>
    <div class="mut" style="margin-top:6px">Ej: <i>Alvear 1234</i> · <i>zona sur</i> · <i>Alvear 1234, zona sur</i>. La ciudad la elegís arriba.</div>
    <div id="b-res">${M.bq.dias ? pintar() : ''}</div><div class="mut" style="margin-top:24px;text-align:center">Versión ${M.VERSION}</div>`;
  };
  M.post.buscar = () => {
    const i = M.$('#b-txt'); if (!i) return;
    i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); M.acts.bBuscar(); } });
    if (!M.bq.dias) i.focus();
    if (M.bq.dias && M.bq.coords) mapa();
  };

  // ---- ciudad: acepta apodos y escrituras sin tilde (galvez, vgg, perez…) ----
  const CIUDADES = ['Rosario', 'Villa Gobernador Gálvez', 'Pérez', 'Funes', 'Roldán', 'Granadero Baigorria', 'Capitán Bermúdez', 'Fray Luis Beltrán', 'San Lorenzo', 'Alvear', 'Soldini', 'Zavalla', 'Ibarlucea', 'Piamonte'];
  const ciudadOk = x => {
    const n = nz(x); if (!n) return '';
    if (/galvez|^vgg$|^v g g$/.test(n)) return 'Villa Gobernador Gálvez';
    if (/perez/.test(n)) return 'Pérez'; if (/baigorria/.test(n)) return 'Granadero Baigorria'; if (/bermudez/.test(n)) return 'Capitán Bermúdez'; if (/roldan/.test(n)) return 'Roldán'; if (/beltran/.test(n)) return 'Fray Luis Beltrán';
    return CIUDADES.find(c => nz(c) === n) || x.trim();
  };
  const ciudades = () => [...new Set([].concat(M.db.config.localidades, CIUDADES, M.db.clientes.flatMap(c => c.dirs.map(d => d.localidad))).filter(Boolean))];
  // ---- interpreta lo que escribió ----
  function interpretar(txt) {
    const cfg = M.db.config, partes = txt.split(','), P = I.parseDireccion(partes[0].trim());
    const raw = (partes[1] || '').trim(), c2 = ciudadOk(raw), esCiudad = !!raw && ciudades().some(c => nz(c) === nz(c2));
    let loc = ciudadOk(M.bqLoc) || cfg.localidades[0], zonaHint = '';
    const q2 = nz(raw.replace(/^zona\s+/i, '')), z2 = raw ? M.zonasConocidas().find(x => nz(x) === q2) : '';
    if (/^zona\s+/i.test(raw)) zonaHint = z2 || raw.replace(/^zona\s+/i, '').trim();
    else if (esCiudad) { loc = c2; zonaHint = z2 || ''; }   // "Pérez" o "Funes" es una ciudad (y, si existe una zona con ese nombre, también se usa)
    else if (z2) zonaHint = z2;
    else if (raw) loc = c2 || loc;
    if (P.altura) return { tipo: 'dir', zonaHint, dir: { calle: P.calle, altura: P.altura, torre: P.torre, piso: P.piso, depto: P.depto, ref: P.ref, barrio: '', zona: '', localidad: loc, provincia: cfg.provincia } };
    const q = nz(txt.replace(/^zona\s+/i, '')), z = M.zonasConocidas().find(x => nz(x) === q) || M.zonasConocidas().find(x => nz(x).includes(q) && q.length >= 3);
    if (z) return { tipo: 'zona', zona: z };
    return { tipo: 'dir', dir: { calle: P.calle, altura: '', torre: '', piso: '', depto: '', ref: '', barrio: '', zona: '', localidad: loc, provincia: cfg.provincia } };
  }

  // Si todavía no hay "círculo" de zona, usa la zona del cliente ya ubicado más cercano (hasta 2,5 km).
  function zonaCercana(p) {
    let mejor = null; M.db.clientes.forEach(c => c.dirs.forEach(d => { if (d.zona && M.tieneCoords(d)) { const k = C.distKm(p, d); if (k <= 2.5 && (!mejor || k < mejor.k)) mejor = { k, z: d.zona }; } }));
    return mejor ? mejor.z : '';
  }
  // ---- la búsqueda ----
  M.acts.bBuscar = async () => {
    M.bqLoc = ciudadOk((M.$('#b-loc').value || '').trim()); if (M.$('#b-loc')) M.$('#b-loc').value = M.bqLoc; try { localStorage.setItem('mobal-ciudad', M.bqLoc); } catch (e) { }
    const txt = (M.$('#b-txt').value || '').trim(), box = M.$('#b-res');
    if (!txt) return M.toast('Escribí una dirección o una zona.', true);
    M.bq = { texto: txt, dir: null, coords: null, zona: '', dias: null, estado: '', verif: '' };
    box.innerHTML = '<div class="mut" style="margin-top:12px">Buscando…</div>';
    const r = interpretar(txt);
    if (r.tipo === 'zona') M.bq.zona = r.zona;
    else {
      M.bq.dir = r.dir; M.bq.zona = r.zonaHint || '';
      try {
        const loc = await M.localizar(r.dir);
        if (loc) { M.bq.coords = { lat: loc.lat, lng: loc.lng }; M.bq.verif = loc.verif; const zp = M.zonaProbable(M.bq.coords); M.bq.zona = r.zonaHint || (zp ? zp.z.zona : zonaCercana(M.bq.coords)); }
        else M.bq.estado = 'No encontré esa dirección en el mapa. Revisá cómo está escrita o probá con la zona (ej: "zona sur").';
      } catch (e) { M.bq.estado = 'El servicio de direcciones no responde ahora. Probá de nuevo en un rato, o buscá por zona.'; }
    }
    if (M.bq.coords || M.bq.zona) { box.innerHTML = '<div class="mut" style="margin-top:12px">Calculando horarios disponibles…</div>'; M.bq.dias = await calcular(); }
    else M.bq.dias = [];
    box.innerHTML = pintar(); if (M.bq.coords) mapa();
  };

  const diasLaborables = () => { const cfg = M.db.config, out = [], desde = C.fechaInicial(); for (let i = 0; i < M.bqRango; i++) { const d = C.sumarDias(desde, i); if (cfg.dias.includes(C.diaSemana(d))) out.push(d); } return out; };
  M.acts.bRango = b => { M.bqRango = +b.n; const hay = M.bq.texto && (M.bq.dias || M.bq.coords || M.bq.zona); M.render(); if (hay) M.acts.bBuscar(); };
  async function calcular() {
    const nuevo = M.bq.coords, zona = M.bq.zona, dur = M.durDefault(), usaInicio = M.tieneInicio();
    const un = async d => {
      const act = M.activosDe(d).sort((a, b) => a.ini - b.ini);
      const cerca = act.filter(t => { const dd = M.dirDe(t); if (!dd) return false; const calle = nz((M.bq.dir || {}).calle); return (zona && nz(dd.zona) === nz(zona)) || (calle && nz(dd.calle) === calle && nz(dd.localidad) === nz((M.bq.dir || {}).localidad)) || (nuevo && M.tieneCoords(dd) && C.distKm(nuevo, dd) <= 3); });
      let horarios = null, sinCalc = false;
      if (nuevo) {
        const puntos = M.puntosDe(act, nuevo, usaInicio), mat = await M.matriz(puntos), trasl = M.armarTrasl(puntos, mat);
        const gaps = C.candidatosDia({ activos: act.map(t => ({ id: t.id, ini: t.ini, dur: t.dur })), dur, jornada: M.jornada(), bloqueos: M.bloqueos(), trasl, usaInicio });
        const set = new Set(); gaps.forEach(g => g.valid.forEach(T => set.add(T)));
        horarios = [...set].sort((a, b) => a - b);
        sinCalc = !mat && !horarios.length;
      }
      return { fecha: d, cerca, total: act.length, horarios, sinCalc };
    };
    const dias = diasLaborables(), out = [];
    for (let k = 0; k < dias.length; k += 4) out.push(...await Promise.all(dias.slice(k, k + 4).map(un)));
    return out;
  }

  // ---- resultados ----
  const chips = (d, lim) => {
    let h = d.horarios; if (!h.length) return '<span class="mut">Sin lugar este día</span>';
    const fino = h.filter(T => T % 30 === 0); if (fino.length >= 3) h = fino;
    const ver = h.slice(0, lim);
    return ver.map(T => `<button class="chip" data-act="bReservar" data-f="${d.fecha}" data-t="${T}">${C.aHora(T)}</button>`).join('') + (h.length > lim ? `<button class="chip mas" data-act="bMasHoras" data-f="${d.fecha}">+${h.length - lim}</button>` : '');
  };
  // Línea del día: todos los servicios (de cualquier zona) y los huecos libres, para no superponer nada.
  const hh = M.aHoraSeg || C.aHora;
  function cardDia(d) {
    const j = M.jornada(), dur = M.durDefault(), act = M.activosDe(d.fecha).sort((a, b) => a.ini - b.ini);
    const ocup = act.map(t => ({ ini: t.ini, fin: t.ini + t.dur, t })).concat(M.bloqueos().map(b => ({ ini: b.ini, fin: b.fin, bloq: true }))).sort((a, b) => a.ini - b.ini);
    const libre = (a, b) => a >= j.ini && b <= j.fin && !ocup.some(o => o.ini < b && o.fin > a);
    const enZona = new Set(d.cerca.map(t => t.id));
    const filas = []; let cur = j.ini;
    const hueco = (a, b) => {
      if (b - a < dur) return;
      let ts = []; for (let T = Math.ceil(a / 30) * 30; T + dur <= b; T += 30) ts.push(T); if (!ts.length || ts[0] - a >= 15) ts.unshift(a);
      if (d.horarios) ts = ts.filter(T => d.horarios.includes(T));
      filas.push(`<div class="tl libre"><span class="tl-h">${C.aHora(a)}–${C.aHora(b)}</span><div class="chips">${ts.length ? ts.slice(0, 6).map(T => `<button class="chip" data-act="bReservar" data-f="${d.fecha}" data-t="${T}">${C.aHora(T)}</button>`).join('') : '<span class="mut">libre, pero no alcanza con el traslado</span>'}</div></div>`);
    };
    ocup.forEach(o => {
      hueco(cur, o.ini);
      if (o.bloq) filas.push(`<div class="tl bloq"><span class="tl-h">${C.aHora(o.ini)}–${C.aHora(o.fin)}</span><span class="mut">Bloqueado</span></div>`);
      else {
        const t = o.t, c = M.cliente(t.clienteId) || {}, dd = M.dirDe(t) || {}, z = enZona.has(t.id);
        const ant = libre(o.ini - 60, o.ini), des = libre(o.fin, o.fin + 60);
        filas.push(`<div class="tl ${z ? 'zona' : ''}"><span class="tl-h">${C.aHora(t.ini)}</span><div><b>${esc(c.nombre || '')}</b> <span class="mut">${esc(dd.zona || dd.barrio || '')}${t.horaSinDefinir ? ' · hora a definir' : ''}</span>${z ? `<div class="tags"><span class="tag ${ant ? 'ok' : ''}">${ant ? '1 h libre antes' : 'ocupado antes'}</span><span class="tag ${des ? 'ok' : ''}">${des ? '1 h libre después' : 'ocupado después'}</span></div>` : ''}</div></div>`);
      }
      cur = Math.max(cur, o.fin);
    });
    hueco(cur, j.fin);
    return `<div class="tarjeta dia"><div class="cabecera-dia"><b>${M.fechaLarga(d.fecha)}</b><span class="mut">${d.total} turno(s)</span></div>
      ${d.cerca.length ? `<div class="mut">En esta zona: ${d.cerca.length} servicio(s)</div>` : ''}
      ${d.sinCalc ? '<div class="mut">No pude calcular el traslado este día.</div>' : ''}${filas.join('') || '<div class="mut">Día sin horarios libres.</div>'}
      ${d.horarios ? '' : '<div class="mut" style="margin-top:6px">Los huecos no cuentan el traslado. Escribí calle y altura para afinarlos.</div>'}</div>`;
  }
  function pintar() {
    const q = M.bq, ds = q.dias || [];
    const titulo = q.dir && q.dir.calle ? esc(`${q.dir.calle} ${q.dir.altura || ''}`.trim() + (q.dir.localidad ? ', ' + q.dir.localidad : '')) : '';
    let h = `<div class="resumen"><div><b>${titulo || 'Zona ' + esc(q.zona)}</b>${q.zona && titulo ? ` · <span style="color:var(--verde)">Zona ${esc(q.zona)}</span>` : ''}</div>
      ${q.coords ? `<div class="mut">${q.verif === 'verificada' ? 'Dirección ubicada en el mapa.' : 'Ubicación aproximada (no encontré la altura exacta).'} ${q.zona ? '' : 'Todavía no tengo zonas calculadas cerca de este punto.'}</div>` : ''}
      ${q.estado ? `<div class="aviso">${esc(q.estado)}</div>` : ''}
      ${q.dir ? `<div class="acciones" style="margin-top:6px"><a class="btn s" target="_blank" rel="noopener" href="${esc(M.mapsUrl(Object.assign({}, q.dir, q.coords ? { lat: q.coords.lat, lng: q.coords.lng, verif: q.verif === 'verificada' ? 'verificada' : '' } : {})).replace('/dir/?api=1&destination=', '/search/?api=1&query='))}">Ver en Google Maps</a></div>` : ''}</div>`;
    if (q.coords) h += '<div id="b-mapa" class="mapa" hidden></div>';
    const pend = sinUbicar(), tot = M.db.turnos.filter(t => C.ocupa(t) && t.estado !== 'realizado' && t.fecha >= C.fechaInicial() && t.fecha <= C.sumarDias(C.fechaInicial(), M.bqRango - 1)).length;
    if (q.dias && q.dias.length) h += `<div class="mut" style="margin:8px 0">Revisé ${tot} servicio(s) ${M.bqRango === 1 ? 'de ese día' : M.bqRango === 7 ? 'de la semana' : M.bqRango === 30 ? 'del mes' : 'de las próximas 2 semanas'}${q.zona ? ` · zona detectada: <b>${esc(q.zona)}</b>` : ' · no pude detectar la zona de esta dirección'}.</div>`;
    if (pend.length) h += `<div class="aviso">${pend.length} dirección(es) de los próximos servicios todavía no están ubicadas en el mapa, así que no puedo compararlas con la que buscaste. <button class="btn s p" data-act="bUbicar">Ubicarlas ahora</button><div id="b-ubic" class="mut"></div></div>`;
    if (!ds.length) return h;
    const zona = ds.filter(d => d.cerca.length), otros = ds.filter(d => !zona.includes(d) && (d.horarios == null || d.horarios.length));
    h += `<div class="sec">Días con servicios en la zona</div>` + (zona.length ? zona.map(cardDia).join('') : '<div class="aviso">Ningún día del período elegido tiene servicios en esa zona. Podés elegir uno de los días libres de abajo.</div>');
    if (otros.length) h += `<details ${zona.length ? '' : 'open'}><summary class="sec">Otros días con lugar (${otros.length})</summary>${otros.map(cardDia).join('')}</details>`;
    return h;
  }
  function mapa() {
    const q = M.bq; if (!q.coords || !M.$('#b-mapa')) return;
    const pins = []; let n = 1;
    (q.dias || []).forEach(d => d.cerca.forEach(t => { const dd = M.dirDe(t); if (M.tieneCoords(dd)) pins.push({ lat: dd.lat, lng: dd.lng, n: n++, estado: t.estado, txt: `${M.fechaCorta(d.fecha)} ${C.aHora(t.ini)} ${esc((M.cliente(t.clienteId) || {}).nombre || '')}` }); }));
    M.dibujarMapa('b-mapa', { pins, nuevo: q.coords, zonas: true });
  }
  const sinUbicar = () => {
    const hoy = C.fechaInicial(), lim = C.sumarDias(hoy, M.bqRango - 1), vistos = new Set(), l = [];
    M.db.turnos.forEach(t => { if (!C.ocupa(t) || t.estado === 'realizado' || t.fecha < hoy || t.fecha > lim) return; const d = M.dirDe(t); if (d && !vistos.has(d.id) && !M.tieneCoords(d) && !d.noEncontrada && (d.textoOrig || (d.calle && d.altura))) { vistos.add(d.id); l.push(d); } });
    return l;
  };
  M.acts.bUbicar = () => M.localizarLote(sinUbicar(), 'b-ubic', () => M.acts.bBuscar());
  M.acts.bMasHoras = b => {
    const d = (M.bq.dias || []).find(x => x.fecha === b.f); if (!d) return;
    M.abrir(`<h3>${M.fechaLarga(d.fecha)}</h3><div class="mut">Horarios con lugar, tocá uno para agendar.</div><div class="chips">${d.horarios.map(T => `<button class="chip" data-act="bReservar" data-f="${d.fecha}" data-t="${T}">${C.aHora(T)}</button>`).join('')}</div><div class="fila" style="margin-top:12px"><button class="btn fijo" data-act="cerrar">Cerrar</button></div>`);
  };


  // ---- reprogramar: muestra los días cerca de la dirección del turno, igual que la búsqueda ----
  M.acts.repro = async b => {
    const t = M.db.turnos.find(x => x.id === b.id); if (!t) return;
    const dd = M.dirDe(t) || {}, c = M.cliente(t.clienteId) || {};
    M.abrir(`<h3>Reprogramar</h3><div class="mut"><b>${esc(c.nombre || '')}</b> · ${esc(M.dirTexto(dd))}${dd.localidad ? ', ' + esc(dd.localidad) : ''}</div>
      <form data-form="repro"><input type="hidden" name="id" value="${t.id}">
      <div class="fila"><label>Nueva fecha<input type="date" name="fecha" id="rp-f" min="${M.hoy()}" required></label><label>Nueva hora<input type="time" name="hora" id="rp-h" step="900" required></label></div>
      <p class="mut">Tocá un horario de abajo para completarlo solo. El turno anterior queda en el historial.</p>
      <div class="fila"><button type="button" class="btn fijo" data-act="cerrar">Volver</button><button class="btn p fijo">Reprogramar</button></div></form>
      <div id="rp-res" class="mut" style="margin-top:12px">Buscando días con lugar cerca de esta dirección…</div>`);
    M.excluirTurno = t.id;
    try {
      const coords = M.tieneCoords(dd) ? { lat: dd.lat, lng: dd.lng } : null, cfg = M.db.config;
      M.bq = { texto: M.dirTexto(dd), dir: { calle: dd.calle || '', altura: dd.altura || '', torre: '', piso: '', depto: '', ref: '', barrio: '', zona: dd.zona || '', localidad: dd.localidad || cfg.localidades[0], provincia: dd.provincia || cfg.provincia }, coords, zona: dd.zona || (coords ? ((M.zonaProbable(coords) || {}).z || {}).zona || '' : ''), dias: null, estado: '', verif: '' };
      const dias = await calcular(); M.bq.dias = dias;
      const zona = dias.filter(d => d.cerca.length), otros = dias.filter(d => !zona.includes(d) && (d.horarios == null || d.horarios.length));
      const arreglar = h => h.replace(/data-act="bReservar"/g, 'data-act="rpElegir"').replace(/<button class="chip mas"[^>]*>[^<]*<\/button>/g, '');
      const box = M.$('#rp-res'); if (!box) return;
      box.className = '';
      box.innerHTML = (coords || M.bq.zona ? '' : '<div class="aviso">Esta dirección no está ubicada en el mapa: los huecos no cuentan el traslado.</div>')
        + `<div class="sec">Días con servicios en la zona${M.bq.zona ? ' (' + esc(M.bq.zona) + ')' : ''}</div>` + (zona.length ? arreglar(zona.map(cardDia).join('')) : '<div class="aviso">Ningún día de las próximas semanas tiene servicios en esa zona.</div>')
        + (otros.length ? `<details ${zona.length ? '' : 'open'}><summary class="sec">Otros días con lugar (${otros.length})</summary>${arreglar(otros.map(cardDia).join(''))}</details>` : '');
    } catch (e) { const box = M.$('#rp-res'); if (box) box.textContent = 'No pude armar la lista de días. Igual podés elegir la fecha y la hora arriba.'; }
    finally { M.excluirTurno = null; }
  };
  M.acts.rpElegir = b => { const f = M.$('#rp-f'), h = M.$('#rp-h'); if (!f || !h) return; f.value = b.f; h.value = C.aHora(+b.t); M.toast(`${M.fechaLarga(b.f)} · ${C.aHora(+b.t)} HS elegido. Tocá Reprogramar.`); f.scrollIntoView({ block: 'center' }); };


  // ================= LISTA DEL MES (tipo planilla, un turno por renglón) =================
  M.est.mes = M.est.mes || ''; M.est.lmCanc = !!M.est.lmCanc;
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  M.vistas.lista = () => {
    const mes = M.est.mes || M.hoy().slice(0, 7), [a, m] = mes.split('-').map(Number);
    const ts = M.db.turnos.filter(t => t.fecha && t.fecha.slice(0, 7) === mes && (M.est.lmCanc || t.estado !== 'cancelado')).sort((x, y) => x.fecha.localeCompare(y.fecha) || x.ini - y.ini);
    const valido = ts.filter(t => t.estado !== 'cancelado'), total = valido.reduce((s, t) => s + (t.valor || 0), 0);
    const dia = f => new Date(f + 'T12:00:00Z').toLocaleDateString('es-AR', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' });
    const filas = ts.map((t, i) => {
      const c = M.cliente(t.clienteId) || {}, d = M.dirDe(t) || {}, prev = ts[i - 1], nuevoDia = !prev || prev.fecha !== t.fecha;
      return `<tr class="${nuevoDia ? 'nd' : ''} st-${t.estado} ${M.esMensual(t) ? 'mens' : ''}"><td>${nuevoDia ? esc(dia(t.fecha)) : ''}</td><td>${t.ini != null ? C.aHora(t.ini) : ''}</td><td>${esc(c.nombre || '')}${M.esMensual(t) ? '<span class="tag mens-p">MENSUAL</span>' : ''}</td><td>${esc(M.dirTexto(d))}${d.localidad ? ', ' + esc(d.localidad) : ''}</td><td>${esc(d.zona || d.barrio || '')}</td><td>${esc(t.plaga || '')}</td><td>${esc(c.tel || '')}</td><td class="num">${t.valor ? M.money(t.valor) : ''}</td><td>${esc(M.ESTADOS[t.estado] || t.estado)}</td></tr>`;
    }).join('');
    return `<h2>Lista del mes</h2>
      <div style="display:flex;gap:8px;align-items:center"><button class="btn s" data-act="lmMes" data-n="-1" style="width:auto">‹</button><b style="flex:1;text-align:center;text-transform:capitalize">${MESES[m - 1]} ${a}</b><button class="btn s" data-act="lmMes" data-n="1" style="width:auto">›</button><button class="btn s" data-act="lmMes" data-n="0" style="width:auto">Este mes</button></div>
      <div class="mut" style="margin:8px 0">${valido.length} turno(s) · ${M.money(total)} en total · <span class="tag mens-p">MENSUAL</span> = cliente mensual <label style="display:flex;gap:8px;align-items:center;margin-top:6px"><input type="checkbox" style="width:auto" data-chg="lmCanc" ${M.est.lmCanc ? 'checked' : ''}> ver cancelados</label></div>
      ${ts.length ? `<div class="tabla-scroll"><table class="planilla"><thead><tr><th>Día</th><th>Hora</th><th>Cliente</th><th>Dirección</th><th>Zona</th><th>Plaga</th><th>Teléfono</th><th>Valor</th><th>Estado</th></tr></thead><tbody>${filas}</tbody></table></div>` : '<div class="aviso">No hay turnos en este mes.</div>'}`;
  };
  M.acts.lmMes = b => { const n = +b.n; if (!n) M.est.mes = ''; else { const [a, m] = (M.est.mes || M.hoy().slice(0, 7)).split('-').map(Number), x = new Date(Date.UTC(a, m - 1 + n, 1)); M.est.mes = x.getUTCFullYear() + '-' + String(x.getUTCMonth() + 1).padStart(2, '0'); } M.render(); };
  M.chg.lmCanc = el => { M.est.lmCanc = el.checked; M.render(); };


  // ================= ACTUALIZACIÓN AUTOMÁTICA =================
  // Al abrir (y al volver a la app) se fija si hay una versión nueva en internet; si la hay, recarga sola. No toca los datos.
  M.buscarActualizacion = async (manual) => {
    try {
      const r = await fetch('index.html?_=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('x');
      const m = (await r.text()).match(/css\/style\.css\?v=([\w-]+)/); const nueva = m && m[1];
      if (nueva && nueva !== M.VERSION) {
        if (sessionStorage.getItem('mobal-recargado') === nueva) { if (manual) M.toast('Hay versión ' + nueva + ' pero este celu sigue mostrando la vieja. Probá cerrar la app y abrirla de nuevo.', true); return; }
        sessionStorage.setItem('mobal-recargado', nueva);
        try { if (window.caches) (await caches.keys()).forEach(k => caches.delete(k)); } catch (e) { }
        location.replace(location.pathname + '?actualizar=' + Date.now() + location.hash); return;
      }
      if (manual) M.toast('Ya tenés la última versión (' + M.VERSION + ').');
    } catch (e) { if (manual) M.toast('No pude revisar: ¿hay internet?', true); }
  };
  M.acts.actualizarApp = () => M.buscarActualizacion(true);
  setTimeout(() => M.buscarActualizacion(false), 1500);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) M.buscarActualizacion(false); });

  // ---- agendar rápido ----
  M.acts.bReservar = b => {
    const d = M.bq.dir || {}, dir = d.calle ? `${d.calle} ${d.altura || ''}`.trim() : `Zona ${M.bq.zona}`;
    M.abrir(`<h3>${M.fechaLarga(b.f)} · ${C.aHora(+b.t)} HS</h3><div class="mut">${esc(dir)}${M.bq.zona ? ' · Zona ' + esc(M.bq.zona) : ''}</div>
      <input type="hidden" id="r-f" value="${b.f}"><input type="hidden" id="r-t" value="${C.aHora(+b.t)}">
      <label style="margin-top:10px">Nombre y apellido<input id="r-nombre" autocomplete="off"></label>
      <div class="fila"><label>Piso<input id="r-piso" value="${esc(d.piso || '')}"></label><label>Depto.<input id="r-depto" value="${esc(d.depto || '')}"></label><label>Torre<input id="r-torre" value="${esc(d.torre || '')}"></label></div>
      <div class="fila"><label>Teléfono<input id="r-tel" type="tel" inputmode="tel"></label><label>Plaga<input id="r-plaga" list="plagas2"></label><datalist id="plagas2"><option>Cucarachas<option>Roedores<option>Hormigas<option>Pulgas<option>Garrapatas<option>Mosquitos<option>Arañas</datalist></div>
      <div class="fila"><label>Valor ($)<input id="r-valor" type="number" min="0" inputmode="numeric"></label><label>Plan<select id="r-plan"><option>Servicio único</option><option>Mensual</option></select></label></div>
      <label>Notas<textarea id="r-obs" placeholder="Observaciones o aclaraciones de este turno" style="min-height:80px"></textarea></label>
      <div class="fila" style="margin-top:12px"><button class="btn fijo" data-act="cerrar">Volver</button><button class="btn fijo" data-act="bGuardar" data-c="0">Guardar pendiente</button><button class="btn p fijo" data-act="bGuardar" data-c="1">Guardar y confirmar</button></div>`);
  };
  M.acts.bGuardar = async b => {
    const g = id => (M.$('#' + id).value || '').trim(), cfg = M.db.config, d = M.bq.dir || {};
    if (!g('r-nombre')) return M.toast('Falta el nombre.', true);
    const f = { nombre: g('r-nombre'), tel: g('r-tel'), tipo: 'Particular', empresa: '', inmueble: '', plaga: g('r-plaga'), servicio: 'Fumigación', plan: g('r-plan') || 'Servicio único', dur: M.durDefault(), valor: +g('r-valor') || 0, pago: '', obs: g('r-obs'), empleadoId: '', fsel: g('r-f'), hsel: g('r-t'),
      dir: { calle: d.calle || '', altura: d.altura || '', torre: g('r-torre'), piso: g('r-piso'), depto: g('r-depto'), barrio: '', zona: M.bq.zona || '', localidad: d.localidad || cfg.localidades[0], provincia: d.provincia || cfg.provincia, ref: d.ref || '' } };
    M.ag = { coords: M.bq.coords ? Object.assign({}, M.bq.coords, { verif: M.bq.verif || 'aproximada' }) : null, sel: null, clienteId: null, recs: null, pre: null };
    M.cerrar(); await M.guardarTurno(f, b.c === '1');
  };

  // ================= RECORRIDO (agenda → Google Maps parada por parada) =================
  M.rec = null;
  const turnoPor = id => M.db.turnos.find(t => t.id === id);
  const activo = t => t && C.ocupa(t) && t.estado !== 'realizado';
  const delDia = f => M.filtrar(M.turnosDe(f), true).filter(activo).sort((a, b) => a.ini - b.ini);
  const gmaps = (d, origen) => M.navUrl(d, origen);
  // El recorrido se arma siempre con lo que hay en la agenda en este momento: si cancelás o movés un turno, cambia solo.
  M.panelRecorrido = f => {
    if (!M.rec || M.rec.fecha !== f) { const n = delDia(f).length; return n && M.est.lista === 'faltan' ? `<button class="btn p grande" data-act="recIniciar">Empezar recorrido (${n} parada${n > 1 ? 's' : ''})</button>` : ''; }
    const resto = delDia(f), hechas = M.turnosDe(f).filter(t => t.estado === 'realizado').length;
    if (!resto.length) return `<div class="recorrido"><b>Recorrido terminado ✔</b><div class="mut">No quedan servicios por hacer en este día.</div><button class="btn" data-act="recFin">Cerrar recorrido</button></div>`;
    const t = resto[0], c = M.cliente(t.clienteId) || {}, d = M.dirDe(t) || {}, primera = hechas === 0;
    const origen = primera && M.tieneInicio() ? M.db.config.inicio : null;
    const sig = resto[1], cd = sig && (M.cliente(sig.clienteId) || {});
    const punto = x => { const dd = M.dirDe(x) || {}; return M.dirBusqueda(dd); };
    const way = resto.slice(0, -1).slice(0, 9).map(punto).join('|');
    const todo = resto.length > 1 ? 'https://www.google.com/maps/dir/?api=1&travelmode=driving' + (origen ? `&origin=${origen.lat},${origen.lng}` : '') + '&destination=' + encodeURIComponent(punto(resto[resto.length - 1])) + (way ? '&waypoints=' + encodeURIComponent(way) : '') : '';
    return `<div class="recorrido"><div class="mut">Recorrido · parada ${hechas + 1} de ${hechas + resto.length}</div>
      <div class="hora">${C.aHora(t.ini)} HS</div><div class="nom">${esc(c.nombre || '')}</div><div>${esc(M.dirTexto(d))}${d.localidad ? ', ' + esc(d.localidad) : ''}</div>
      ${t.obs || c.obs ? `<div class="nota">${esc([c.obs, t.obs].filter(Boolean).join(' · '))}</div>` : ''}
      <div class="mut" style="margin-top:6px">${origen ? 'Sale desde tu punto de partida.' : 'Sale desde donde estés ahora.'}</div>
      <div class="acciones" style="margin-top:8px">${M.dirGpsFalta(d).length ? `<button class="btn r grande" data-act="gpsAviso" data-id="${t.id}">⚠ Dirección incompleta: ver aviso</button>` : `<a class="btn p grande" target="_blank" rel="noopener" href="${esc(gmaps(d, origen))}">Ir con ${M.navNombre()}</a>`}</div>
      <div class="acciones"><button class="btn" data-act="recCobrar" data-id="${t.id}">Realizado y cobrado</button><button class="btn r" data-act="cancelar" data-id="${t.id}">Cancelar</button></div>
      ${sig ? `<div class="mut" style="margin-top:8px">Después: ${C.aHora(sig.ini)} ${esc(cd.nombre || '')} · ${esc(M.dirTexto(M.dirDe(sig) || {}))}</div>` : '<div class="mut" style="margin-top:8px">Es la última parada.</div>'}
      <div class="acciones" style="margin-top:6px">${todo ? `<a class="btn s" target="_blank" rel="noopener" href="${esc(todo)}">Ver todo lo que falta en un solo mapa</a>` : ''}<button class="btn s" data-act="recFin">Terminar recorrido</button></div></div>`;
  };
  M.acts.recIniciar = () => { if (!delDia(M.est.fecha).length) return M.toast('No hay servicios por hacer.', true); M.rec = { fecha: M.est.fecha }; M.render(); };
  M.acts.recFin = () => { M.rec = null; M.render(); };
  M.acts.recCobrar = b => M.acts.cobrado({ id: b.id });

  // ================= CANCELADOS (aparte, fuera de la lista del día) =================
  M.vistas.cancelados = () => {
    const l = M.db.turnos.filter(t => t.estado === 'cancelado').sort((a, b) => (b.fecha + String(b.ini).padStart(4, '0')).localeCompare(a.fecha + String(a.ini).padStart(4, '0')));
    return `<h2>Cancelados</h2><div class="mut">Acá quedan guardados todos los servicios cancelados. No aparecen en la agenda del día ni ocupan horario. ${l.length} en total.</div>` +
      (l.map(t => { const c = M.cliente(t.clienteId) || { nombre: '(cliente borrado)' }, d = M.dirDe(t) || {}; return `<div class="tarjeta"><div class="cabecera-dia"><b>${esc(c.nombre)}</b><span class="mut">${M.fechaCorta(t.fecha)} · ${C.aHora(t.ini)} HS</span></div>
        <div>${esc(M.dirTexto(d))}</div><div class="mut">${esc([d.zona || d.barrio, t.plaga].filter(Boolean).join(' · '))}</div>
        ${t.cancel ? `<div class="mut">Motivo: ${esc(t.cancel.motivo || 'sin motivo')} · ${esc(t.cancel.por || '')} · ${new Date(t.cancel.cuando).toLocaleDateString('es-AR', { timeZone: C.TZ })}</div>` : ''}
        <div class="acciones"><button class="btn s" data-act="ficha" data-id="${t.clienteId}">Ver ficha</button></div></div>`; }).join('') || '<div class="tarjeta mut">No hay servicios cancelados.</div>');
  };
})();
