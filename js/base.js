// MOBAL — base: datos, utilidades, proveedores de mapas, ventanas. Todo cuelga de window.M
(function () {
  const C = Core, M = window.M = { C };
  const KEY = 'mobal-borrador-v1';

  const PLANTILLAS = {
    confirmacion: 'Hola {nombre}, te confirmamos tu servicio de MOBAL Fumigaciones el {fecha} a las {hora} en {direccion}. Cualquier cambio avisanos por acá.',
    recordatorio: 'Hola {nombre}, te recordamos que mañana {fecha} a las {hora} pasamos por {direccion} para el servicio de fumigación.',
    en_camino: 'Hola {nombre}, nuestro técnico va en camino a {direccion}. Llegamos en unos minutos.',
    antes: 'Hola {nombre}, antes del tratamiento: guardá alimentos y utensilios, y mantené a mascotas y niños fuera del lugar. Contanos si hay algo que debamos saber.',
    despues: 'Hola {nombre}, indicaciones posteriores al tratamiento: ventilá el ambiente según lo indicado por el técnico y esperá antes de limpiar las superficies tratadas.',
    seguimiento: 'Hola {nombre}, ¿cómo te fue después del servicio? Si ves actividad de plagas, avisanos y lo revisamos.',
    proxima: 'Hola {nombre}, se acerca tu próxima visita de MOBAL Fumigaciones ({fecha}). ¿Te queda bien a las {hora}?',
    resena: 'Hola {nombre}, gracias por confiar en MOBAL Fumigaciones. Si quedaste conforme, ¿nos dejás una reseña? Nos ayuda mucho.'
  };
  const NOMBRES_PLANTILLA = { confirmacion: 'Confirmación de turno', recordatorio: 'Recordatorio de visita', en_camino: 'Personal en camino', antes: 'Indicaciones previas', despues: 'Indicaciones posteriores', seguimiento: 'Seguimiento del servicio', proxima: 'Recordatorio de próxima visita', resena: 'Solicitud de reseña' };

  const vacio = () => ({
    v: 1,
    config: { nombre: 'MOBAL FUMIGACIONES', tel: '', wa: '', mail: '', dir: '', localidades: ['Rosario'], provincia: 'Santa Fe', dias: [1, 2, 3, 4, 5], ini: '08:00', fin: '18:00', dur: 25, bloqueos: [], inicio: { texto: '', lat: null, lng: null }, trasladoManual: null, plantillas: PLANTILLAS },
    clientes: [], turnos: [], cobros: [], empleados: [], planes: [], tarifas: [], actividad: []
  });
  M.NOMBRES_PLANTILLA = NOMBRES_PLANTILLA;

  let db;
  try { db = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { db = null; }
  // Completa lo que le falte a una base vieja o a una copia de otro celu, para que nunca se rompa la pantalla.
  const arreglar = d => {
    const v = vacio(); d.config = Object.assign({}, v.config, d.config || {});
    if (!Array.isArray(d.config.localidades) || !d.config.localidades.length) d.config.localidades = v.config.localidades;
    if (!Array.isArray(d.config.bloqueos)) d.config.bloqueos = []; if (!Array.isArray(d.config.dias)) d.config.dias = v.config.dias;
    ['clientes', 'turnos', 'cobros', 'empleados', 'planes', 'tarifas', 'actividad'].forEach(k => { if (!Array.isArray(d[k])) d[k] = []; });
    d.clientes.forEach(c => { if (!Array.isArray(c.dirs)) c.dirs = []; });
    return d;
  };
  M.db = arreglar(db || vacio());
  M.db.config.plantillas = Object.assign({}, PLANTILLAS, M.db.config.plantillas || {});
  M.sesion = { verComo: null }; // id de empleado, o null = administrador

  M.guardar = () => { try { localStorage.setItem(KEY, JSON.stringify(M.db)); return true; } catch (e) { M.toast('No se pudo guardar en este navegador.', true); return false; } };
  M.reemplazarDb = d => { M.db = arreglar(d); M.db.config.plantillas = Object.assign({}, PLANTILLAS, M.db.config.plantillas || {}); M.guardar(); };
  M.vaciarDb = () => M.reemplazarDb(vacio());

  // ---------- utilidades ----------
  M.$ = (s, r = document) => r.querySelector(s);
  M.$$ = (s, r = document) => [...r.querySelectorAll(s)];
  M.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  M.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  M.money = n => '$' + Math.round(n || 0).toLocaleString('es-AR');
  M.hoy = () => C.ahoraAR().fecha;
  M.quien = () => { const e = M.db.empleados.find(x => x.id === M.sesion.verComo); return e ? e.nombre : 'Administrador'; };
  M.esAdmin = () => !M.sesion.verComo;
  M.puede = p => M.esAdmin() || !!(M.db.empleados.find(x => x.id === M.sesion.verComo) || { permisos: {} }).permisos[p];
  M.log = (accion, detalle) => { M.db.actividad.push({ cuando: new Date().toISOString(), usuario: M.quien(), accion, detalle: detalle || '' }); };
  M.fechaLarga = f => new Date(f + 'T12:00:00Z').toLocaleDateString('es-AR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).toUpperCase().replace(',', '');
  M.fechaCorta = f => new Date(f + 'T12:00:00Z').toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  M.ESTADOS = { pendiente: 'Pendiente', confirmado: 'Confirmado', en_camino: 'En camino', realizado: 'Realizado', cancelado: 'Cancelado', reprogramar: 'Reprogramar' };
  M.badge = e => `<span class="badge e-${e}">${M.ESTADOS[e]}</span>`;

  M.cliente = id => M.db.clientes.find(c => c.id === id);
  M.dirTexto = d => d ? `${d.calle || ''} ${d.altura || ''}${d.torre ? ' - Torre ' + d.torre : ''}${d.piso ? ', Piso ' + d.piso : ''}${d.depto ? ', Depto. ' + d.depto : ''}`.trim() || (d.barrio || d.zona || 'Sin dirección') : 'Sin dirección';
  // Lo que se busca en el mapa: SOLO calle, altura, localidad y provincia. Torre, piso, depto y referencias no entran.
  M.dirBusqueda = d => [`${d.calle || ''} ${d.altura || ''}`.trim(), d.localidad, d.provincia, 'Argentina'].filter(Boolean).join(', ');
  M.dirUnidad = d => [d.torre, d.piso && 'Piso ' + d.piso, d.depto && 'Depto. ' + d.depto].filter(Boolean).join(', ');
  M.dirCompleta = d => [M.dirTexto(d), d.barrio, d.localidad, d.provincia, 'Argentina'].filter(Boolean).join(', ');
  M.dirDe = t => { const c = M.cliente(t.clienteId); return c ? (c.dirs.find(d => d.id === t.dirId) || c.dirs[0]) : null; };
  M.tieneCoords = d => d && d.lat != null && d.lng != null;
  // El GPS recibe SIEMPRE el texto de la dirección agendada (calle altura, ciudad, provincia): es lo que ve el usuario. Solo se usan coordenadas si fueron cargadas a mano.
  M.mapsUrl = d => 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(M.dirBusqueda(d));
  // App de navegación elegida en este celu: 'google' o 'waze'.
  M.navApp = () => { try { return localStorage.getItem('mobal-nav') === 'waze' ? 'waze' : 'google'; } catch (e) { return 'google'; } };
  M.navNombre = () => M.navApp() === 'waze' ? 'Waze' : 'Google Maps';
  // Link para navegar a una dirección con la app elegida. Siempre con el texto de la dirección (nunca coordenadas).
  M.navUrl = (d, origen) => M.navApp() === 'waze'
    ? 'https://waze.com/ul?navigate=yes&q=' + encodeURIComponent(M.dirBusqueda(d))
    : M.mapsUrl(d) + '&travelmode=driving' + (origen ? `&origin=${origen.lat},${origen.lng}` : '');
  // Qué le falta a una dirección para poder navegar sin riesgo de ir a otro lado.
  M.dirGpsFalta = d => { const f = []; if (!d || !d.calle) f.push('la calle'); if (!d || !d.altura) f.push('la altura'); if (!d || !d.localidad) f.push('la ciudad'); return f; };
  M.turnosDe = f => M.db.turnos.filter(t => t.fecha === f).sort((a, b) => a.ini - b.ini);
  M.activosDe = f => M.db.turnos.filter(t => t.fecha === f && C.ocupa(t) && t.id !== M.excluirTurno);
  M.saldo = t => (t.valor || 0) - C.cobrado(t.id, M.db.cobros);
  M.durDefault = () => M.db.config.dur;
  M.telKey = s => { const d = String(s || '').replace(/\D/g, ''); return d.length > 10 ? d.slice(-10) : d; };

  M.mensaje = (clave, t) => {
    const c = M.cliente(t.clienteId), d = M.dirDe(t);
    return (M.db.config.plantillas[clave] || '').replace('{nombre}', c ? c.nombre : '').replace('{fecha}', M.fechaCorta(t.fecha)).replace('{hora}', C.aHora(t.ini)).replace('{direccion}', M.dirTexto(d));
  };
  M.waUrl = (tel, texto) => 'https://wa.me/' + String(tel || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(texto || '');

  // ---------- ventanas ----------
  M.toast = (txt, mal) => { const t = M.$('#toast'); t.textContent = txt; t.className = mal ? 'mal' : ''; t.style.display = 'block'; clearTimeout(M._tt); M._tt = setTimeout(() => t.style.display = 'none', 3200); };
  M.abrir = html => { const m = M.$('#modal'); m.innerHTML = `<div class="caja">${html}</div>`; m.classList.add('on'); };
  M.cerrar = () => { M.$('#modal').classList.remove('on'); M.$('#modal').innerHTML = ''; };
  M.confirmar = (msg, si = 'Confirmar') => new Promise(res => {
    M.abrir(`<p>${msg}</p><div class="fila"><button class="btn fijo" data-act="no">Volver</button><button class="btn p fijo" data-act="si">${si}</button></div>`);
    const h = e => { const b = e.target.closest('[data-act]'); if (!b || !['si', 'no'].includes(b.dataset.act)) return; e.stopPropagation(); M.$('#modal').removeEventListener('click', h, true); M.cerrar(); res(b.dataset.act === 'si'); };
    M.$('#modal').addEventListener('click', h, true);
  });

  // ---------- proveedores externos (provisorios hasta tener Google Maps) ----------
  const cache = {};
  async function pedir(url) {
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 9000);
    try { const r = await fetch(url, { signal: ctl.signal, headers: { 'Accept-Language': 'es' } }); if (!r.ok) throw new Error(r.status); return await r.json(); }
    finally { clearTimeout(to); }
  }
  // Localiza una dirección. verif = 'verificada' solo si el proveedor encontró la altura exacta.
  M.VERSION = 'v27-20261222';
  M.CENTRO = { lat: -32.9468, lng: -60.6393 }; M.MAX_KM = 60; // las direcciones son del Gran Rosario: un resultado a más de 60 km se descarta
  const lejos = r => r && C.distKm(r, M.CENTRO) > M.MAX_KM;
  async function nominatim(calle, d) {
    const q = encodeURIComponent([calle, d.localidad, d.provincia, 'Argentina'].filter(Boolean).join(', '));
    const j = await pedir(`https://nominatim.openstreetmap.org/search?format=json&limit=1&addressdetails=1&countrycodes=ar&viewbox=-61.0,-32.6,-60.5,-33.1&bounded=0&q=${q}`);
    return j.length ? { lat: +j[0].lat, lng: +j[0].lon, verif: j[0].address && j[0].address.house_number ? 'verificada' : 'aproximada', nombre: j[0].display_name } : null;
  }
  async function photon(calle, d) {
    const q = encodeURIComponent([calle, d.localidad, d.provincia].filter(Boolean).join(', '));
    const j = await pedir(`https://photon.komoot.io/api/?limit=1&lat=${M.CENTRO.lat}&lon=${M.CENTRO.lng}&q=${q}`);
    const f = j.features && j.features[0]; if (!f || !f.properties || f.properties.countrycode !== 'AR') return null;
    return { lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0], verif: f.properties.housenumber ? 'verificada' : 'aproximada', nombre: f.properties.name || '' };
  }
  // Devuelve {lat,lng,verif} o null (no se encontró). Lanza error solo si NINGÚN servicio respondió.
  M.localizar = async d => {
    const calle = `${d.calle || ''} ${d.altura || ''}`.trim(); // sin torre, piso, depto ni referencias
    let r = null, fallo = 0;
    try { r = await nominatim(calle, d); } catch (e) { fallo++; }
    if (lejos(r)) r = null;
    if (!r) { try { r = await photon(calle, d); } catch (e) { fallo++; } if (lejos(r)) r = null; }
    if (!r && fallo === 2) throw new Error('sin servicio');
    return r;
  };
  // Matriz de tiempos de manejo (minutos) y distancias (km). null si el servicio no responde.
  M.matriz = async puntos => {
    if (puntos.length < 2) return puntos.length ? { dur: [[0]], dist: [[0]] } : null;
    const key = puntos.map(p => p.lat.toFixed(5) + ',' + p.lng.toFixed(5)).join(';');
    if (cache[key]) return cache[key];
    try {
      const j = await pedir('https://router.project-osrm.org/table/v1/driving/' + puntos.map(p => p.lng + ',' + p.lat).join(';') + '?annotations=duration,distance');
      if (j.code !== 'Ok') return null;
      return (cache[key] = { dur: j.durations, dist: j.distances.map(r => r.map(x => x == null ? null : x / 1000)) });
    } catch (e) { return null; }
  };
  // Función de traslado para un día. Nunca inventa: usa la ruta calculada o el valor manual de respaldo configurado; si no hay, null.
  M.armarTrasl = (puntos, mat, mapa = {}) => {
    const idx = {}; puntos.forEach((p, i) => idx[p.id] = i);
    const uso = { ruta: 0, manual: 0 };
    const f = (a, b) => {
      a = mapa[a] || a; b = mapa[b] || b;
      if (a === b) return 0;
      if (mat && idx[a] != null && idx[b] != null && mat.dur[idx[a]][idx[b]] != null) { uso.ruta++; return Math.ceil(mat.dur[idx[a]][idx[b]] / 60); }
      const m = M.db.config.trasladoManual;
      if (m != null && m !== '') { uso.manual++; return +m; }
      return null;
    };
    f.uso = uso; f.dist = (a, b) => (mat && idx[a] != null && idx[b] != null ? mat.dist[idx[a]][idx[b]] : null);
    return f;
  };
  M.puntosDe = (activos, nuevo, usarInicio) => {
    const p = [];
    if (nuevo && nuevo.lat != null) p.push({ id: 'nuevo', lat: nuevo.lat, lng: nuevo.lng });
    const ini = M.db.config.inicio; if (usarInicio && ini && ini.lat != null) p.push({ id: 'inicio', lat: ini.lat, lng: ini.lng });
    activos.forEach(t => { const d = M.dirDe(t); if (M.tieneCoords(d)) p.push({ id: t.id, lat: d.lat, lng: d.lng }); });
    return p;
  };
  M.jornada = () => ({ ini: C.aMin(M.db.config.ini), fin: C.aMin(M.db.config.fin) });
  M.bloqueos = () => M.db.config.bloqueos.map(b => ({ ini: C.aMin(b.ini), fin: C.aMin(b.fin) }));
  M.activosCore = (f, ignorarId) => M.activosDe(f).filter(t => t.id !== ignorarId).map(t => ({ id: t.id, ini: t.ini, dur: t.dur }));
  M.tieneInicio = () => { const i = M.db.config.inicio; return !!(i && i.lat != null); };
})();
