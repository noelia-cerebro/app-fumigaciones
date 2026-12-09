// MOBAL — importar la planilla "AGENDA MENSUAL" (Excel o CSV). Las funciones de texto son puras y se prueban con node tests/importar.test.js
(function (root) {
  const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const limpiar = s => String(s == null ? '' : s).replace(/[​-‏‪-‮⁠﻿]/g, '').replace(/ /g, ' ').trim();
  const titulo = s => limpiar(s).toLowerCase().replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase());

  // "28-04-2026", "28/04/2026", "4/7/26", número de serie de Excel → 'YYYY-MM-DD' o null
  function parseFecha(v) {
    if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Date.UTC(1899, 11, 30) + v * 86400000).toISOString().slice(0, 10);
    const m = limpiar(v).match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);
    if (!m) return null;
    let d = +m[1], mo = +m[2], y = +m[3]; if (y < 100) y += 2000;
    if (mo > 12 && d <= 12) [d, mo] = [mo, d];
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    const dt = new Date(Date.UTC(y, mo - 1, d, 12)); if (dt.getUTCMonth() !== mo - 1) return null;
    return dt.toISOString().slice(0, 10);
  }

  // "16:30", "4:00 PM", "14,00" (14:00), "15,30", "17 hs", "8:00/8:15", "10/10,30", "10:00:00 a.m." → minutos o null
  function parseHora(v) {
    let s = limpiar(v).toLowerCase().replace(/a\.\s*m\./g, 'am').replace(/p\.\s*m\./g, 'pm');
    if (!s || /certificado/.test(s)) return null;
    s = s.split('/')[0].trim();
    const m = s.match(/^(\d{1,2})(?:[:,.](\d{1,2}))?(?::\d{2})?\s*(am|pm)?\s*(?:hs?\.?)?(?![\d:,.])(?:\s+\S.*)?$/);
    if (!m) return null;
    let h = +m[1], mi = m[2] == null ? 0 : (m[2].length === 1 ? +m[2] * 10 : +m[2]);
    if (m[3] === 'pm' && h < 12) h += 12; if (m[3] === 'am' && h === 12) h = 0;
    if (h > 23 || mi > 59) return null;
    return h * 60 + mi;
  }

  // Teléfono: saca marcas invisibles; "(Jorgelina)" pasa a contacto; texto sin números se descarta.
  function parseTel(v) {
    let s = limpiar(v), contacto = '';
    const p = s.match(/\(([^)]*)\)/); if (p) { contacto = p[1].trim(); s = s.replace(p[0], '').trim(); }
    const digs = s.replace(/\D/g, '');
    if (digs.length < 6) return { tel: '', contacto };
    return { tel: s.replace(/[^\d+\-\s]/g, '').replace(/\s+/g, ' ').trim(), contacto };
  }
  const telClave = s => { const d = String(s || '').replace(/\D/g, ''); return d.length > 10 ? d.slice(-10) : d; };

  function parsePrecio(v) { if (typeof v === 'number') return v; const s = limpiar(v).replace(/[^\d.,]/g, '').replace(/,/g, ''); const n = parseFloat(s); return isNaN(n) ? 0 : n; }

  // Separa la DIRECCIÓN (calle y altura: lo único que se busca en el mapa) de la UNIDAD (monoblock/torre, piso, depto) y las referencias.
  // "Alice 5072 monoblock 10 piso 1b" → calle Alice, altura 5072, torre "Monoblock 10", piso 1b.
  function parseDireccion(v) {
    const orig = limpiar(v); let ref = [], s = orig;
    s = s.replace(/\(([^)]*)\)?/g, (m, t) => { if (t.trim()) ref.push(t.trim()); return ' '; }).replace(/\s+/g, ' ').trim();
    let m = s.match(/^(calle\s+\d+)\s*(?:n[°º.]?|-|–)\s*(\d+)(.*)$/i) || s.match(/^(.*?)\s+n[°º]\s*(\d+)(.*)$/i) || s.match(/^(.*?[^\d\s])\s+(\d{1,5})\b(.*)$/);
    if (!m) return { calle: s, altura: '', torre: '', piso: '', depto: '', ref: ref.join(' · '), resto: '', orig };
    const calle = m[1].trim(), altura = m[2]; let r = ' ' + m[3] + ' ', torre = '', piso = '', depto = '';
    const tom = (re, f) => { const x = r.match(re); if (x) { f(x); r = r.replace(x[0], ' '); } };
    tom(/\b(monoblock|monobloc|torre|n[uú]cleo|edificio|block|bloque)\s*([\w]+)/i, x => { torre = (x[1][0].toUpperCase() + x[1].slice(1).toLowerCase()).replace(/^Nucleo$/, 'Núcleo') + ' ' + x[2]; });
    tom(/\bpiso\s*([\w]+)/i, x => { piso = x[1]; });
    if (!piso) tom(/\b(pb|planta baja)\b/i, () => { piso = 'PB'; });
    tom(/\b(?:depto|dpto|dto|departamento|dep)\.?\s*([\w]+)/i, x => { depto = x[1]; });
    let resto = r.replace(/[\/,\-–]+/g, ' ').replace(/\s+/g, ' ').trim();
    const resto2 = r.replace(/^[\s\/,\-–.]+|[\s\/,\-–.]+$/g, '').trim();
    if (resto && !depto && /^[\w\/ ]{1,10}$/.test(resto2) && /\d/.test(resto2)) { depto = resto2.replace(/^\//, '').trim(); resto = ''; }
    if (resto) ref.push(resto);
    return { calle, altura, torre, piso, depto, ref: ref.join(' · '), resto: '', orig };
  }

  const zonaCanonica = z => {
    const n = norm(z); if (!n) return '';
    if (/^(v ?g ?g|vgg)$/.test(n.replace(/ /g, ' '))) return 'VGG';
    const m = n.match(/^rosario (?:zona )?(sur|norte|oeste|centro)$/); if (m) return titulo(m[1]);
    return titulo(limpiar(z));
  };
  const localidadDe = (zona, cfg) => {
    const z = norm(zona);
    if (/roldan/.test(z)) return 'Roldán'; if (/bermudez/.test(z)) return 'Capitán Bermúdez'; if (/^v ?g ?g$|villa gobernador/.test(z)) return 'Villa Gobernador Gálvez';
    return (cfg.localidades && cfg.localidades[0]) || 'Rosario';
  };
  const ESTADOS = { cancelado: 'cancelado', cobrado: 'realizado', confirmado: 'confirmado', pendiente: 'pendiente', reprogramado: 'reprogramar', realizado: 'realizado' };
  const mapEstado = v => (limpiar(v) ? (ESTADOS[norm(v)] || null) : 'pendiente');
  const mapServicio = t => { const n = norm(t); return /desrat/.test(n) ? 'Desratización' : /desinfec/.test(n) ? 'Desinfección' : n ? 'Fumigación' : 'Fumigación'; };
  const mapInmueble = t => { const n = norm(t); return { departamento: 'Departamento', casa: 'Casa', local: 'Local', oficina: 'Oficina' }[n] || (n ? 'Otro' : ''); };
  const mapMedio = t => { const n = norm(t); return n === 'efectivo' ? 'Efectivo' : n === 'transferencia' ? 'Transferencia' : 'Otro'; };
  const nombreClave = s => norm(s).split(' ')[0] || '';

  // Encabezados por nombre (cada hoja tiene columnas distintas)
  const CAMPOS = { fecha: 'fecha', hora: 'hora', tipo: 'tipo', lugar: 'lugar', cliente: 'cliente', telefono: 'tel', 'telefono secundario': 'tel2', direccion: 'dir', zona: 'zona', tratamiento: 'trat', m2: 'm2', precio: 'precio', 'forma de pago': 'pago', factura: 'factura', estado: 'estado', observaciones: 'obs', pagado: 'pagado' };
  function mapearColumnas(filas) {
    for (let i = 0; i < Math.min(filas.length, 10); i++) {
      const h = filas[i].map(norm); if (!h.includes('fecha') || !h.includes('cliente')) continue;
      const col = {}; h.forEach((x, k) => { if (CAMPOS[x] && col[CAMPOS[x]] == null) col[CAMPOS[x]] = k; });
      if (col.hora == null && h[col.fecha + 1] === '') col.hora = col.fecha + 1; // la hoja de noviembre deja el título de HORA vacío
      return { fila: i, col };
    }
    return null;
  }

  // Lee todas las hojas y devuelve las filas ya interpretadas + las omitidas con su motivo.
  function leerHojas(hojas) { // hojas: [{nombre, filas:[[...]]}]
    const rows = [], omitidas = [], hojasLeidas = [];
    hojas.forEach(h => {
      const mp = mapearColumnas(h.filas);
      if (!mp) { omitidas.push({ hoja: h.nombre, fila: 0, motivo: 'La hoja no tiene encabezados FECHA y CLIENTE' }); return; }
      let n = 0;
      for (let i = mp.fila + 1; i < h.filas.length; i++) {
        const f = h.filas[i], g = k => (mp.col[k] == null ? '' : f[mp.col[k]]);
        const cliente = limpiar(g('cliente')), dir = limpiar(g('dir')), fecha = parseFecha(g('fecha')), horaTxt = limpiar(g('hora'));
        if (!cliente && !dir && !limpiar(g('fecha'))) continue; // fila vacía o de relleno
        const ref = { hoja: h.nombre, fila: i + 1 };
        if (!fecha) { omitidas.push(Object.assign(ref, { motivo: 'Sin fecha válida', cliente })); continue; }
        if (!cliente) { omitidas.push(Object.assign(ref, { motivo: 'Sin nombre de cliente', cliente: '' })); continue; }
        if (/certificado/i.test(horaTxt) || (/certificado/i.test(limpiar(g('obs'))) && !limpiar(g('trat')) && !parseTel(g('tel')).tel)) { omitidas.push(Object.assign(ref, { motivo: 'Solo certificado (el módulo de certificados todavía no existe)', cliente })); continue; }
        const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], nh = norm(h.nombre), mh = MESES.findIndex(x => nh.includes(x)), ah = (nh.match(/\b(20\d\d)\b/) || [])[1];
        const dudosa = (mh >= 0 && +fecha.slice(5, 7) !== mh + 1) || (ah && fecha.slice(0, 4) !== ah);
        const estado = mapEstado(g('estado'));
        rows.push({ hoja: h.nombre, fila: i + 1, fecha, ini: parseHora(g('hora')), horaTxt, tipo: norm(g('tipo')), lugar: g('lugar'), cliente, tel: g('tel'), tel2: g('tel2'), dir: g('dir'), zona: g('zona'), trat: limpiar(g('trat')), m2: limpiar(g('m2')), precio: parsePrecio(g('precio')), pago: g('pago'), factura: norm(g('factura')) === 'si', estado: estado || 'pendiente', estadoRaro: estado ? '' : limpiar(g('estado')), dudosa: !!dudosa, obs: limpiar(g('obs')), pagado: parsePrecio(g('pagado')) });
        n++;
      }
      hojasLeidas.push({ nombre: h.nombre, filas: n });
    });
    return { rows, omitidas, hojasLeidas };
  }

  // Arma el plan de importación sin tocar la base: clientes, turnos y cobros nuevos. db/cfg = estado actual de la app.
  function construir(rows, db, cfg, uid, durDef, iniJornada) {
    const clientes = [], turnos = [], cobros = [], av = { horaSinDefinir: 0, repetidos: 0, cobroPorPrecio: 0, estadoRaro: 0, telDistinto: 0, sinTel: 0 };
    const existentes = db.clientes.map(c => ({ c, k: telClave(c.tel), n: nombreClave(c.nombre) }));
    const nuevos = [];
    const buscar = (k, n, nombreCompleto) => {
      const pool = existentes.concat(nuevos);
      if (k) return (pool.find(x => x.k === k && x.n === n) || {}).c || null;
      return (pool.find(x => !x.k && norm(x.c.nombre) === norm(nombreCompleto)) || {}).c || null;
    };
    const claves = new Set(db.turnos.map(t => t.clienteId + '|' + t.fecha + '|' + t.ini));
    rows.forEach(r => {
      const T = parseTel(r.tel), T2 = parseTel(r.tel2), k = telClave(T.tel), n = nombreClave(r.cliente);
      let c = buscar(k, n, r.cliente), esNuevo = false;
      if (!c) {
        c = { id: uid(), nombre: r.cliente, tipo: /particular/.test(r.tipo) ? 'Particular' : 'Empresa', tel: T.tel, tel2: T2.tel, email: '', empresa: '', contacto: T.contacto || T2.contacto, obs: '', dirs: [], origen: 'planilla', creado: new Date().toISOString() };
        if (!T.tel) av.sinTel++;
        clientes.push(c); nuevos.push({ c, k, n }); esNuevo = true;
      } else if (!c.tel2 && T2.tel) c.tel2 = T2.tel;
      const P = parseDireccion(r.dir), zona = zonaCanonica(r.zona), loc = localidadDe(r.zona, cfg);
      let d = c.dirs.find(x => norm(x.textoOrig) === norm(P.orig) && P.orig);
      if (!d && P.orig) { d = { id: uid(), calle: P.calle, altura: P.altura, torre: P.torre, piso: P.piso, depto: P.depto, barrio: '', zona, localidad: loc, provincia: cfg.provincia || 'Santa Fe', ref: P.ref, textoOrig: P.orig, partida: true, lat: null, lng: null, verif: '', _nueva: true }; c.dirs.push(d); }
      if (!d) { d = c.dirs[0]; }
      let ini = r.ini, sinHora = false;
      if (ini == null) { ini = iniJornada; sinHora = true; if (r.estado !== 'cancelado') av.horaSinDefinir++; }
      const clave = c.id + '|' + r.fecha + '|' + ini;
      if (claves.has(clave)) { av.repetidos++; return; }
      claves.add(clave);
      if (r.estadoRaro) av.estadoRaro++;
      const notas = [r.obs, r.m2 && !/^[-–]$/.test(r.m2) && !/indefinido/i.test(r.m2) ? 'M2: ' + r.m2 : '', r.estadoRaro ? 'Estado en planilla: ' + r.estadoRaro : '', sinHora && r.horaTxt ? 'Hora en planilla: ' + r.horaTxt : '', r.dudosa ? 'Revisar la fecha: está en la hoja ' + r.hoja : '', nombreClave(r.cliente) !== nombreClave(c.nombre) || norm(r.cliente) !== norm(c.nombre) ? 'En la planilla figura como: ' + r.cliente : '', P.resto && !P.ref ? '' : ''].filter(Boolean).join(' · ');
      const t = { id: uid(), clienteId: c.id, dirId: d ? d.id : '', fecha: r.fecha, ini, dur: durDef, plaga: titulo(r.trat), servicio: mapServicio(r.trat), inmueble: mapInmueble(r.lugar), plan: /mensual/i.test(r.obs) ? 'Mensual' : /quincenal/i.test(r.obs) ? 'Quincenal' : 'Servicio único', obs: notas, valor: r.precio, pagoPrevisto: /indefinido/i.test(r.pago) ? '' : mapMedio(r.pago), estado: r.estado, empleadoId: '', factura: r.factura, horaSinDefinir: sinHora, origen: 'planilla', hojaOrigen: r.hoja + ' fila ' + r.fila, creado: { por: 'Importación', cuando: new Date().toISOString() }, historial: [{ cuando: new Date().toISOString(), por: 'Importación', cambio: 'Importado de la planilla (' + r.hoja + ', fila ' + r.fila + ')' }] };
      if (r.estado === 'realizado') {
        t.finalizado = r.fecha + 'T12:00:00Z';
        let monto = r.pagado; if (!monto && r.precio) { monto = r.precio; av.cobroPorPrecio++; }
        if (monto > 0) cobros.push({ id: uid(), turnoId: t.id, clienteId: c.id, monto, medio: mapMedio(r.pago), fecha: r.fecha, obs: r.pagado ? 'Importado de la planilla' : 'Importado: la planilla dice COBRADO y no tiene monto en PAGADO; se tomó el precio', por: 'Importación', origen: 'planilla' });
      }
      turnos.push(t);
    });
    return { clientes, turnos, cobros, av, nuevosClientes: clientes.length };
  }

  const api = { norm, limpiar, parseFecha, parseHora, parseTel, telClave, parsePrecio, parseDireccion, zonaCanonica, localidadDe, mapEstado, leerHojas, construir, mapearColumnas };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Imp = api;
})(typeof window !== 'undefined' ? window : globalThis);
