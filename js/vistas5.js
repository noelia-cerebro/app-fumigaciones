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
    if (o.nuevo) { pts.push([o.nuevo.lat, o.nuevo.lng]); L.marker([o.nuevo.lat, o.nuevo.lng], { icon: L.divIcon({ className: '', html: '<div class="pin nuevo">+</div>', iconSize: [26, 26], iconAnchor: [13, 13] }) }).bindPopup('Dirección nueva').addTo(map); }
    if (pts.length) map.fitBounds(pts, { padding: [30, 30], maxZoom: 15 }); else map.setView([-32.9468, -60.6393], 11);
    setTimeout(() => map.invalidateSize(), 50);
  };
  M.mapaAgendar = () => {
    const p = M.ag.coords; if (!p) return;
    const fecha = (M.$('#f-fecha') || {}).value, pins = M.activosDe(fecha || M.hoy()).map((t, i) => ({ t, d: M.dirDe(t) })).filter(x => M.tieneCoords(x.d)).map((x, i) => ({ lat: x.d.lat, lng: x.d.lng, n: i + 1, estado: x.t.estado, txt: `${C.aHora(x.t.ini)} ${esc((M.cliente(x.t.clienteId) || {}).nombre || '')}` }));
    const zp = M.zonaProbable(p), box = M.$('#zona-sug'), inp = M.$('#f-zona');
    if (box) box.innerHTML = zp ? `Zona probable: <b style="color:var(--verde)">${esc(zp.z.zona)}</b> (a ${(zp.d / 1000).toFixed(1)} km del centro de la zona).` : 'Todavía no hay zonas calculadas cerca de este punto.';
    if (zp && inp && !inp.value) inp.value = zp.z.zona;
    M.dibujarMapa('mapa-ag', { pins, nuevo: p, zonas: true });
  };
  const postAg = M.post.agendar; M.post.agendar = () => { if (postAg) postAg(); if (M.ag.coords) M.mapaAgendar(); };
  M.mapaDia = () => {
    const f = M.est.mapaFecha, l = M.filtrar(M.turnosDe(f)).filter(t => C.ocupa(t));
    const pins = l.map((t, i) => ({ t, d: M.dirDe(t), i })).filter(x => M.tieneCoords(x.d)).map(x => ({ lat: x.d.lat, lng: x.d.lng, n: x.i + 1, estado: x.t.estado, txt: `${C.aHora(x.t.ini)} ${esc((M.cliente(x.t.clienteId) || {}).nombre || '')}<br>${esc(M.dirTexto(x.d))}` }));
    M.dibujarMapa('mapa-dia', { pins, zonas: true, linea: true });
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
    const clon = { clientes: JSON.parse(JSON.stringify(M.db.clientes)), turnos: M.db.turnos };
    const plan = planDe(lect.rows, clon), av = plan.av;
    M._imp = { rows: lect.rows, archivo: nombreArchivo };
    const motivos = lect.omitidas.reduce((a, o) => (a[o.motivo] = (a[o.motivo] || 0) + 1, a), {});
    const fechas = plan.turnos.map(t => t.fecha).sort();
    M.abrir(`<h3>Importar “${esc(nombreArchivo)}”</h3>
      <div class="mut">Hojas leídas: ${lect.hojasLeidas.map(h => esc(h.nombre) + ' (' + h.filas + ')').join(', ') || 'ninguna'}</div>
      <div class="tiles" style="margin:10px 0"><div class="tile"><b>${plan.turnos.length}</b><span>Turnos a importar</span></div><div class="tile"><b>${plan.clientes.length}</b><span>Clientes nuevos</span></div><div class="tile"><b>${plan.cobros.length}</b><span>Cobros</span></div></div>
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
  M.acts.localizarTodo = async () => {
    const pend = []; M.db.clientes.forEach(c => c.dirs.forEach(d => { if (!M.tieneCoords(d) && !d.noEncontrada && (d.textoOrig || (d.calle && d.altura))) pend.push(d); }));
    const box = M.$('#loc-prog'); if (!pend.length) { if (box) box.textContent = 'No hay direcciones pendientes.'; return M.toast('No hay direcciones pendientes de localizar.'); }
    M._stopLoc = false; let ok = 0, no = 0;
    for (let i = 0; i < pend.length && !M._stopLoc; i++) {
      const d = pend[i], b = M.$('#loc-prog');
      if (b) b.innerHTML = `Localizando ${i + 1} de ${pend.length}… (${ok} encontradas, ${no} no) <button class="btn s" data-act="pararLoc">Parar</button>`;
      try { const r = await M.localizar(d); if (r) { d.lat = r.lat; d.lng = r.lng; d.verif = r.verif; ok++; } else { d.noEncontrada = true; no++; } }
      catch (e) { M.guardar(); if (b) b.innerHTML = 'El servicio de direcciones no responde. Lo localizado hasta ahora quedó guardado; podés seguir más tarde.'; return; }
      if (i % 10 === 9) M.guardar(); await sleep(1100);
    }
    M.guardar(); const b = M.$('#loc-prog'); if (b) b.textContent = `Listo: ${ok} localizadas, ${no} no encontradas${M._stopLoc ? ' (detenido, podés seguir)' : ''}. Las no encontradas se corrigen a mano en Agendar cliente.`;
  };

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
  M.render(); cargarIncluida();
})();
