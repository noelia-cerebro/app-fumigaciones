// MOBAL — mapa con zonas, importar planilla, localizar direcciones en lote y carga de la planilla incluida
(function () {
  const M = window.M, C = M.C, esc = M.esc, I = window.Imp;
  const COLOR = { pendiente: '#FFC400', confirmado: '#7CFF00', en_camino: '#35A7FF', realizado: '#299B46', cancelado: '#FF4D4D', reprogramar: '#FF8A00' };
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // ================= MAPA =================
  // Zonas según tus propios clientes ya localizados: centro = promedio, radio = el 90 % de los puntos (mínimo 800 m). Es aproximado.
  M.zonasCalculadas = () => {
    const g = {};
    M.db.clientes.forEach(c => c.dirs.forEach(d => { if (M.tieneCoords(d) && d.zona) (g[d.zona] = g[d.zona] || []).push(d); }));
    return Object.entries(g).filter(([, a]) => a.length >= 2).map(([zona, a]) => {
      const lat = a.reduce((s, x) => s + x.lat, 0) / a.length, lng = a.reduce((s, x) => s + x.lng, 0) / a.length;
      const ds = a.map(x => C.distKm({ lat, lng }, x) * 1000).sort((x, y) => x - y);
      return { zona, lat, lng, n: a.length, r: Math.max(800, ds[Math.min(ds.length - 1, Math.ceil(ds.length * 0.9) - 1)]) };
    });
  };
  M.zonaProbable = p => {
    let mejor = null;
    M.zonasCalculadas().forEach(z => { const d = C.distKm(p, z) * 1000; if (!mejor || d / z.r < mejor.rel) mejor = { z, d, rel: d / z.r }; });
    return mejor && mejor.rel <= 1.5 ? mejor : null;
  };
  M._mapas = {};
  M.dibujarMapa = (id, o) => {
    const el = M.$('#' + id); if (!el) return;
    if (!window.L) { el.hidden = false; el.innerHTML = '<div class="aviso" style="margin:10px">El mapa no se puede mostrar en esta vista (se bloquea la carga de mapas). Abrí la app desde el repositorio o desde un sitio publicado y se ve.</div>'; return; }
    if (M._mapas[id]) { M._mapas[id].remove(); delete M._mapas[id]; }
    el.hidden = false; el.innerHTML = '';
    const map = L.map(el, { zoomControl: true }); M._mapas[id] = map;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
    const pts = [];
    if (o.zonas) M.zonasCalculadas().forEach(z => { L.circle([z.lat, z.lng], { radius: z.r, color: '#7CFF00', weight: 1, dashArray: '5 5', fillOpacity: 0.05 }).bindTooltip(`Zona ${z.zona} (${z.n} clientes)`, { permanent: true, direction: 'center', opacity: .8 }).addTo(map); });
    (o.pins || []).forEach(p => { pts.push([p.lat, p.lng]); L.marker([p.lat, p.lng], { icon: L.divIcon({ className: '', html: `<div class="pin" style="background:${COLOR[p.estado] || '#fff'}">${p.n}</div>`, iconSize: [26, 26], iconAnchor: [13, 13] }) }).bindPopup(p.txt).addTo(map); });
    if (o.linea && pts.length > 1) L.polyline(pts, { color: '#7CFF00', weight: 2, opacity: .7 }).addTo(map);
    if (o.partida) { pts.push([o.partida.lat, o.partida.lng]); L.marker([o.partida.lat, o.partida.lng], { icon: L.divIcon({ className: '', html: '<div class="pin nuevo">P</div>', iconSize: [26, 26], iconAnchor: [13, 13] }) }).bindPopup('Punto de partida').addTo(map); }
    if (o.nuevo) { pts.push([o.nuevo.lat, o.nuevo.lng]); L.marker([o.nuevo.lat, o.nuevo.lng], { icon: L.divIcon({ className: '', html: '<div class="pin nuevo">+</div>', iconSize: [26, 26], iconAnchor: [13, 13] }) }).bindPopup('Dirección nueva').addTo(map); }
    if (pts.length) map.fitBounds(pts, { padding: [30, 30], maxZoom: 15 }); else map.setView([-32.9468, -60.6393], 11);
    setTimeout(() => map.invalidateSize(), 50);
  };
  M.mapaAgendar = () => {
    const p = M.ag.coords; if (!p) return;
    const fecha = (M.$('#f-fecha') || {}).value, pins = M.activosDe(fecha || M.hoy()).map((t, i) => ({ t, d: M.dirDe(t) })).filter(x => M.tieneCoords(x.d)).map((x, i) => ({ lat: x.d.lat, lng: x.d.lng, n: i + 1, estado: x.t.estado, txt: `${C.aHora(x.t.ini)} ${esc((M.cliente(x.t.clienteId) || {}).nombre || '')}` }));
    const zp = M.zonaProbable(p), box = M.$('#zona-sug'), inp = M.$('#f-zona');
    if (box) box.innerHTML = zp ? `Zona probable: <b style="color:var(--verde)">${esc(zp.z.zona)}</b> (a ${(zp.d / 1000).toFixed(1)} km del centro de la zona).` : 'Todavía no hay zonas calculadas cerca de este punto.';
    if (zp && inp && !inp.value) inp.value = zp.z.zona; if (M.refrescarZonaDias) M.refrescarZonaDias();
    M.dibujarMapa('mapa-ag', { pins, nuevo: p, zonas: true });
  };
  const postAg = M.post.agendar; M.post.agendar = () => { if (postAg) postAg(); if (M.ag.coords) M.mapaAgendar(); };
  M.mapaDia = () => {
    const f = M.est.mapaFecha, l = M.filtrar(M.turnosDe(f), true).filter(t => C.ocupa(t));
    const conC = l.filter(t => M.tieneCoords(M.dirDe(t))), sin = l.length - conC.length;
    const pins = l.map((t, i) => ({ t, d: M.dirDe(t), i })).filter(x => M.tieneCoords(x.d)).map(x => ({ lat: x.d.lat, lng: x.d.lng, n: x.i + 1, estado: x.t.estado, txt: `${C.aHora(x.t.ini)} ${esc((M.cliente(x.t.clienteId) || {}).nombre || '')}<br>${esc(M.dirTexto(x.d))}` }));
    const est = M.$('#mapa-est');
    const sinC = l.filter(t => !M.tieneCoords(M.dirDe(t))), dd = t => M.dirDe(t) || {};
    const sinDir = sinC.filter(t => !(dd(t).textoOrig || (dd(t).calle && dd(t).altura))).length, noEnc = sinC.filter(t => dd(t).noEncontrada).length, faltan = sin - sinDir - noEnc;
    if (est) est.innerHTML = !l.length ? 'No hay servicios en esta fecha.' : `<b>${conC.length} de ${l.length}</b> servicios de este día están ubicados en el mapa.` + (faltan > 0 && M.esAdmin() ? ` <button class="btn s p" data-act="localizarDia">Ubicar los ${faltan} que faltan</button>` : '') + (sinDir ? `<div>${sinDir} sin dirección cargada en la planilla.</div>` : '') + (noEnc ? `<div>${noEnc} con una dirección que el buscador no encontró: corregila a mano en Agendar cliente.</div>` : '') + '<div id="mapa-est2" class="mut"></div>';
    M.dibujarMapa('mapa-dia', { pins, zonas: true, linea: true, partida: M.tieneInicio() ? M.db.config.inicio : null });
  };
  const postMapa = M.post.mapa; M.post.mapa = () => { if (postMapa) postMapa(); M.mapaDia(); };

  // ================= IMPORTAR PLANILLA =================
  const postCfg = M.post.configuracion;
  M.post.configuracion = () => {
    if (postCfg) postCfg();
    const f = M.$('#imp-xlsx'); if (!f) return;
    f.onchange = async e => {
      const file = e.target.files[0]; if (!file) return;
      if (!window.XLSX) return M.toast('No se pudo cargar el lector de Excel (hace falta internet).', true);
      try {
        const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
        const hojas = wb.SheetNames.map(n => ({ nombre: n, filas: XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '' }) }));
        M.vistaPrevia(I.leerHojas(hojas), file.name);
      } catch (x) { M.toast('No pude leer ese archivo. ¿Es la planilla en Excel o CSV?', true); }
    };
  };
  const planDe = (rows, base) => I.construir(rows, base, M.db.config, M.uid, M.durDefault(), C.aMin(M.db.config.ini));
  M.vistaPrevia = (lect, nombreArchivo, silencioso) => {
    // Solo se cargan los turnos de hoy en adelante: lo anterior ya pasó y puede haberse reprogramado o cambiado.
    const hoy = M.hoy(), antes = lect.rows.filter(r => r.fecha < hoy).length;
    if (!silencioso) lect = Object.assign({}, lect, { rows: lect.rows.filter(r => r.fecha >= hoy) });
    const clon = { clientes: JSON.parse(JSON.stringify(M.db.clientes)), turnos: M.db.turnos };
    const plan = planDe(lect.rows, clon), av = plan.av;
    M._imp = { rows: lect.rows, archivo: nombreArchivo };
    const motivos = lect.omitidas.reduce((a, o) => (a[o.motivo] = (a[o.motivo] || 0) + 1, a), {});
    const fechas = plan.turnos.map(t => t.fecha).sort();
    M.abrir(`<h3>Importar “${esc(nombreArchivo)}”</h3>
      <div class="mut">Hojas leídas: ${lect.hojasLeidas.map(h => esc(h.nombre) + ' (' + h.filas + ')').join(', ') || 'ninguna'}</div>
      <div class="tiles" style="margin:10px 0"><div class="tile"><b>${plan.turnos.length}</b><span>Turnos a importar</span></div><div class="tile"><b>${plan.clientes.length}</b><span>Clientes nuevos</span></div><div class="tile"><b>${plan.cobros.length}</b><span>Cobros</span></div></div>
      ${!silencioso ? `<div class="aviso bien">Se cargan solo los turnos de <b>hoy (${M.fechaCorta(hoy)}) en adelante</b>. ${antes} turno(s) anteriores a hoy no se importan.</div>` : ''}
      ${fechas.length ? `<div class="mut">Fechas: ${M.fechaCorta(fechas[0])} a ${M.fechaCorta(fechas[fechas.length - 1])}</div>` : ''}
      <div class="aviso">Cada turno se guarda con el estado que dice la planilla (CONFIRMADO, COBRADO, CANCELADO…). Si una hoja no tiene columna ESTADO, queda como <b>pendiente</b>: no marco nada como realizado por mi cuenta.</div>
      ${lect.rows.filter(r => r.dudosa).length ? `<div class="aviso">${lect.rows.filter(r => r.dudosa).length} fecha(s) caen en otro mes u otro año que el de su hoja (¿error de tipeo?). Se importan igual con la nota “Revisar la fecha”: ${lect.rows.filter(r => r.dudosa).slice(0, 6).map(r => esc(r.hoja.split(' ')[0]) + ' fila ' + r.fila + ' (' + r.fecha.split('-').reverse().join('/') + ')').join(', ')}${lect.rows.filter(r => r.dudosa).length > 6 ? '…' : ''}.</div>` : ''}
      ${av.repetidos ? `<div class="mut">${av.repetidos} turno(s) repetido(s) o ya importados: no se duplican.</div>` : ''}
      ${av.horaSinDefinir ? `<div class="mut">${av.horaSinDefinir} turno(s) sin hora clara (“A coordinar”, vacía…): quedan con la etiqueta “hora a definir”.</div>` : ''}
      ${av.cobroPorPrecio ? `<div class="mut">${av.cobroPorPrecio} turno(s) dicen COBRADO sin monto en PAGADO: se registró el cobro por el precio.</div>` : ''}
      ${av.sinTel ? `<div class="mut">${av.sinTel} cliente(s) sin teléfono.</div>` : ''}
      ${av.estadoRaro ? `<div class="mut">${av.estadoRaro} turno(s) con un estado que no reconozco: quedan pendientes, con el texto original en las notas.</div>` : ''}
      ${Object.keys(motivos).length ? `<div class="sec">No se importan</div>${Object.entries(motivos).map(([m, n]) => `<div class="mut">${n} fila(s): ${esc(m)}</div>`).join('')}` : ''}
      <div class="mut" style="margin-top:8px">Las direcciones se importan sin ubicación en el mapa. Después usá “Localizar direcciones pendientes”.</div>
      <div class="fila" style="margin-top:12px"><button class="btn fijo" data-act="cerrar">Cancelar</button><button class="btn p fijo" data-act="aplicarImport" ${plan.turnos.length ? '' : 'disabled'}>Importar ${plan.turnos.length} turnos</button></div>`);
    if (silencioso) M.acts.aplicarImport();
  };
  M.acts.aplicarImport = () => {
    const im = M._imp; if (!im) return;
    const plan = planDe(im.rows, M.db), id = M.uid(), tag = o => { o.imp = id; return o; };
    plan.clientes.forEach(tag); plan.turnos.forEach(tag); plan.cobros.forEach(tag);
    M.db.clientes.concat(plan.clientes).forEach(c => c.dirs.forEach(d => { if (d._nueva) { d.imp = id; delete d._nueva; } })); // marca solo las direcciones que entran ahora
    M.db.clientes.push(...plan.clientes); M.db.turnos.push(...plan.turnos); M.db.cobros.push(...plan.cobros);
    (M.db.importaciones = M.db.importaciones || []).push({ id, cuando: new Date().toISOString(), archivo: im.archivo, turnos: plan.turnos.length, clientes: plan.clientes.length });
    M.log('Planilla importada', `${im.archivo}: ${plan.turnos.length} turnos, ${plan.clientes.length} clientes`); M.guardar(); M._imp = null; M.cerrar(); M.render();
    M.toast(`Importados ${plan.turnos.length} turnos y ${plan.clientes.length} clientes.`);
  };
  M.acts.deshacerImport = async () => {
    const u = (M.db.importaciones || []).slice(-1)[0]; if (!u) return M.toast('No hay importaciones para deshacer.', true);
    if (!(await M.confirmar(`Se borran los ${u.turnos} turnos, los clientes y los cobros que entraron con “${esc(u.archivo)}”. Lo demás no se toca.`, 'Deshacer'))) return;
    const d = M.db; d.turnos = d.turnos.filter(t => t.imp !== u.id); d.cobros = d.cobros.filter(c => c.imp !== u.id);
    d.clientes = d.clientes.filter(c => c.imp !== u.id); d.clientes.forEach(c => { c.dirs = c.dirs.filter(x => x.imp !== u.id); });
    d.importaciones.pop(); M.log('Importación deshecha', u.archivo); M.guardar(); M.render(); M.toast('Importación deshecha.');
  };

  // ================= LOCALIZAR EN LOTE (1 pedido por segundo, como pide el servicio gratuito) =================
  M._stopLoc = false;
  M.acts.pararLoc = () => { M._stopLoc = true; };
  // Localiza direcciones de a una por segundo. Si un pedido falla, espera y reintenta; no se corta por un error suelto.
  M.localizarLote = async (dirs, boxId, alTerminar) => {
    const box = () => M.$('#' + boxId);
    if (M._locCorriendo) return M.toast('Ya se está localizando. Esperá a que termine.', true);
    if (!dirs.length) { if (box()) box().textContent = 'No hay direcciones pendientes.'; return M.toast('No hay direcciones pendientes de localizar.'); }
    M._locCorriendo = true; M._stopLoc = false; let ok = 0, no = 0, err = 0, seguidos = 0;
    for (let i = 0; i < dirs.length && !M._stopLoc; i++) {
      const d = dirs[i];
      if (box()) box().innerHTML = `Localizando ${i + 1} de ${dirs.length}… ${ok} encontradas, ${no} no encontradas, ${err} con error <button class="btn s" data-act="pararLoc">Parar</button>`;
      let r, fallo = true;
      for (let intento = 0; intento < 3 && fallo && !M._stopLoc; intento++) {
        try { r = await M.localizar(d); fallo = false; } catch (e) { if (intento < 2) await sleep(3000 * (intento + 1)); }
      }
      if (fallo) { err++; seguidos++; d.errLoc = true; if (seguidos >= 8) break; }
      else { seguidos = 0; delete d.errLoc; if (r) { d.lat = r.lat; d.lng = r.lng; d.verif = r.verif; ok++; } else { d.noEncontrada = true; no++; } }
      if (i % 5 === 4) M.guardar(); await sleep(1100);
    }
    M.guardar(); M._locCorriendo = false;
    const corte = seguidos >= 8 ? ' Se cortó porque fallaron 8 seguidas: revisá tu internet y volvé a tocar el botón.' : M._stopLoc ? ' (detenido)' : '';
    if (box()) box().innerHTML = `Listo: ${ok} localizadas, ${no} no encontradas, ${err} con error.${err ? ' Tocá el botón de nuevo para reintentar las que dieron error.' : ''}${corte}${no ? ' Las no encontradas se corrigen a mano en Agendar cliente.' : ''}`;
    if (alTerminar) alTerminar();
  };
  const pendientes = soloDia => {
    const hoy = M.hoy(), prio = {}; // prioridad: primero los turnos de hoy en adelante, por fecha
    M.db.turnos.forEach(t => { if (!C.ocupa(t)) return; const k = t.fecha >= hoy ? t.fecha : '9' + t.fecha; if (!prio[t.dirId] || k < prio[t.dirId]) prio[t.dirId] = k; });
    const l = []; M.db.clientes.forEach(c => c.dirs.forEach(d => { if (!M.tieneCoords(d) && !d.noEncontrada && (d.textoOrig || (d.calle && d.altura))) l.push(d); }));
    const dia = new Set(M.turnosDe(M.est.mapaFecha).map(t => t.dirId));
    return (soloDia ? l.filter(d => dia.has(d.id)) : l).sort((a, b) => (prio[a.id] || 'z').localeCompare(prio[b.id] || 'z'));
  };
  M.acts.localizarTodo = () => { M.db.clientes.forEach(c => c.dirs.forEach(d => { delete d.errLoc; })); return M.localizarLote(pendientes(false), 'loc-prog'); };
  M.acts.localizarDia = () => M.localizarLote(pendientes(true), 'mapa-est2', () => { M.render(); });

  // ================= PLANILLA INCLUIDA (solo existe en la copia que armé para vos) =================
  async function cargarIncluida() {
    if (M.db.turnos.length || (M.db.importaciones || []).length) return;
    try {
      const r = await fetch('datos/diciembre-2026.json'); if (!r.ok) return;
      const j = await r.json(); M._imp = { rows: j.rows, archivo: j.archivo };
      const plan = planDe(j.rows, M.db);
      if (!plan.turnos.length) return;
      M.acts.aplicarImport(); M.est.fecha = C.fechaInicial(); M.est.mapaFecha = M.est.fecha;
    } catch (e) { /* no hay planilla incluida: normal */ }
  }
  // Direcciones importadas antes de esta mejora: separo la unidad (piso, depto, monoblock) y reintento las que no se habían encontrado.
  function migrarDirs() {
    let n = 0;
    M.db.clientes.forEach(c => c.dirs.forEach(d => {
      if (!d.textoOrig || d.partida) return;
      const P = I.parseDireccion(d.textoOrig); d.calle = P.calle; d.altura = P.altura; d.torre = P.torre; d.piso = P.piso; d.depto = P.depto; d.ref = P.ref; d.partida = true;
      if (d.noEncontrada) delete d.noEncontrada; n++;
    }));
    if (n) M.guardar();
  }
  migrarDirs(); M.render(); cargarIncluida();
})();
