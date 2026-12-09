// ====== Datos (se guardan en este navegador) ======
const KEY = 'fumigaciones-v1';
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const RADIO_CERCA_KM = 6; // un turno "cerca" = a menos de esto
const DIAS_A_MIRAR = 21;

const def = {
  horario: { ini: 8, fin: 18, dur: 60, tecnicos: 2, dias: [1, 2, 3, 4, 5] },
  zonas: [],
  tecnicos: [],
  turnos: []
};
let db = JSON.parse(localStorage.getItem(KEY) || 'null') || def;
const guardar = () => localStorage.setItem(KEY, JSON.stringify(db));
const $ = id => document.getElementById(id);

// ====== Geocodificación (OpenStreetMap, gratis) ======
async function geocodificar(texto) {
  const url = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ar&q=' + encodeURIComponent(texto);
  const r = await fetch(url, { headers: { 'Accept-Language': 'es' } });
  const j = await r.json();
  if (!j.length) return null;
  return { lat: +j[0].lat, lng: +j[0].lon, nombre: j[0].display_name };
}
function km(a, b) {
  const R = 6371, rad = x => x * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function zonaMasCercana(p) {
  let best = null;
  db.zonas.forEach(z => { const d = km(p, z); if (!best || d < best.d) best = { z, d }; });
  return best;
}

// ====== Horarios ======
function slotsDelDia() {
  const { ini, fin, dur } = db.horario, out = [];
  for (let m = ini * 60; m + dur <= fin * 60; m += dur) {
    out.push(String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'));
  }
  return out;
}
const fechaISO = d => d.toISOString().slice(0, 10);
function turnosDe(fecha) { return db.turnos.filter(t => t.fecha === fecha); }

// Sugerencias: primero los días que ya tienen turnos cerca de esa dirección
function sugerir(punto, zonaId) {
  const sugeridos = [], hoy = new Date();
  for (let i = 1; i <= DIAS_A_MIRAR; i++) {
    const d = new Date(hoy); d.setDate(hoy.getDate() + i);
    if (!db.horario.dias.includes(d.getDay())) continue;
    const f = fechaISO(d), del = turnosDe(f);
    const libres = slotsDelDia().filter(s => del.filter(t => t.hora === s).length < db.horario.tecnicos);
    if (!libres.length) continue;
    let distMin = null;
    del.forEach(t => { const x = km(punto, t); if (distMin === null || x < distMin) distMin = x; });
    let tipo, orden;
    if (distMin !== null && distMin <= RADIO_CERCA_KM) { tipo = 'cerca'; orden = 0 + distMin / 100; }
    else if (!del.length) { tipo = 'vacio'; orden = 1; }
    else { tipo = 'otra'; orden = 2; }
    sugeridos.push({ fecha: f, d, libres, tipo, distMin, n: del.length, orden: orden + i / 1000 });
  }
  return sugeridos.sort((a, b) => a.orden - b.orden).slice(0, 8);
}

// ====== Pantalla: nuevo turno ======
let puntoActual = null, zonaActual = null, eleccion = null;

$('btn-buscar').onclick = async () => {
  const texto = $('direccion').value.trim();
  if (!texto) return;
  if (!db.zonas.length) { $('estado').textContent = 'Primero cargá al menos una zona en "Zonas y horarios".'; return; }
  $('estado').textContent = 'Buscando la dirección…';
  try {
    const p = await geocodificar(texto);
    if (!p) { $('estado').textContent = 'No encontré esa dirección. Probá agregando localidad y provincia.'; return; }
    puntoActual = p; zonaActual = zonaMasCercana(p); eleccion = null;
    $('estado').textContent = 'Encontrada: ' + p.nombre;
    $('resultado').hidden = false; $('form-turno').hidden = true;
    $('zona-detectada').innerHTML = `Zona: <b>${zonaActual.z.nombre}</b> (a ${zonaActual.d.toFixed(1)} km del centro)`;
    pintarDias(sugerir(p, zonaActual.z.id));
  } catch (e) { $('estado').textContent = 'No pude conectar con el buscador de direcciones. Revisá internet.'; }
};

function pintarDias(lista) {
  const cont = $('dias'); cont.innerHTML = '';
  if (!lista.length) { cont.textContent = 'No hay días con lugar en las próximas semanas.'; return; }
  lista.forEach(s => {
    const etiqueta = s.tipo === 'cerca' ? `<span class="tag">ya hay ${s.n} turno(s) por la zona · a ${s.distMin.toFixed(1)} km</span>`
      : s.tipo === 'vacio' ? `<span class="tag alt">día libre</span>`
      : `<span class="tag otra">ese día están en otras zonas</span>`;
    const div = document.createElement('div'); div.className = 'dia';
    div.innerHTML = `<h3>${s.d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })} ${etiqueta}</h3><div class="slots"></div>`;
    s.libres.forEach(h => {
      const b = document.createElement('button'); b.className = 'slot'; b.textContent = h;
      b.onclick = () => {
        document.querySelectorAll('.slot.sel').forEach(x => x.classList.remove('sel')); b.classList.add('sel');
        eleccion = { fecha: s.fecha, hora: h };
        $('elegido').textContent = `${s.d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })} a las ${h}`;
        $('form-turno').hidden = false;
      };
      div.querySelector('.slots').appendChild(b);
    });
    cont.appendChild(div);
  });
}

$('btn-guardar').onclick = () => {
  if (!eleccion || !puntoActual) return;
  db.turnos.push({
    id: Date.now(), ...eleccion,
    cliente: $('cliente').value.trim(), telefono: $('telefono').value.trim(), notas: $('notas').value.trim(),
    direccion: $('direccion').value.trim(), lat: puntoActual.lat, lng: puntoActual.lng,
    zona: zonaActual.z.nombre, tecnico: $('tecnico').value
  });
  guardar();
  ['direccion', 'cliente', 'telefono', 'notas'].forEach(i => $(i).value = '');
  $('resultado').hidden = true; $('estado').textContent = 'Turno guardado ✔'; puntoActual = eleccion = null;
};

// ====== Pantalla: agenda ======
function pintarAgenda() {
  const desde = $('ag-desde').value || fechaISO(new Date()), zona = $('ag-zona').value;
  const lista = db.turnos.filter(t => t.fecha >= desde && (!zona || t.zona === zona))
    .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  const cont = $('lista-agenda'); cont.innerHTML = '';
  if (!lista.length) { cont.textContent = 'No hay turnos.'; return; }
  let ult = '';
  lista.forEach(t => {
    if (t.fecha !== ult) {
      ult = t.fecha; const h = document.createElement('h3');
      h.textContent = new Date(t.fecha + 'T12:00').toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
      cont.appendChild(h);
    }
    const d = document.createElement('div'); d.className = 'turno';
    d.innerHTML = `<b>${t.hora}</b> · ${t.cliente || 'Sin nombre'} · <small>${t.zona}${t.tecnico ? ' · ' + t.tecnico : ''}</small><br>${t.direccion}<br><small>${t.telefono || ''} ${t.notas || ''}</small>`;
    const x = document.createElement('button'); x.textContent = 'Cancelar'; x.className = 'danger';
    x.onclick = () => { if (confirm('¿Cancelar este turno?')) { db.turnos = db.turnos.filter(y => y.id !== t.id); guardar(); pintarAgenda(); } };
    d.appendChild(x); cont.appendChild(d);
  });
}
$('ag-desde').onchange = $('ag-zona').onchange = pintarAgenda;

// ====== Pantalla: ajustes ======
function pintarAjustes() {
  const h = db.horario;
  $('h-ini').value = h.ini; $('h-fin').value = h.fin; $('h-dur').value = h.dur; $('h-tec').value = h.tecnicos;
  $('dias-semana').innerHTML = '';
  DIAS.forEach((n, i) => {
    const l = document.createElement('label'); l.style.flexDirection = 'row'; l.style.gap = '4px';
    l.innerHTML = `<input type="checkbox" ${h.dias.includes(i) ? 'checked' : ''}> ${n}`;
    l.querySelector('input').onchange = e => {
      h.dias = e.target.checked ? [...new Set([...h.dias, i])] : h.dias.filter(x => x !== i); guardar();
    };
    $('dias-semana').appendChild(l);
  });
  $('lista-zonas').innerHTML = '';
  db.zonas.forEach(z => {
    const li = document.createElement('li'); li.textContent = `${z.nombre} — ${z.dir} `;
    const x = document.createElement('button'); x.textContent = 'Quitar'; x.className = 'danger';
    x.onclick = () => { db.zonas = db.zonas.filter(y => y.id !== z.id); guardar(); pintarAjustes(); };
    li.appendChild(x); $('lista-zonas').appendChild(li);
  });
  $('lista-tecnicos').innerHTML = '';
  db.tecnicos.forEach(t => {
    const li = document.createElement('li'); li.textContent = t + ' ';
    const x = document.createElement('button'); x.textContent = 'Quitar'; x.className = 'danger';
    x.onclick = () => { db.tecnicos = db.tecnicos.filter(y => y !== t); guardar(); pintarAjustes(); refrescarSelects(); };
    li.appendChild(x); $('lista-tecnicos').appendChild(li);
  });
}
['h-ini', 'h-fin', 'h-dur', 'h-tec'].forEach(id => $(id).onchange = () => {
  db.horario.ini = +$('h-ini').value; db.horario.fin = +$('h-fin').value;
  db.horario.dur = +$('h-dur').value; db.horario.tecnicos = +$('h-tec').value; guardar();
});
$('btn-zona').onclick = async () => {
  const nombre = $('z-nombre').value.trim(), dir = $('z-dir').value.trim();
  if (!nombre || !dir) return;
  try {
    const p = await geocodificar(dir);
    if (!p) { alert('No encontré esa dirección de referencia.'); return; }
    db.zonas.push({ id: Date.now(), nombre, dir, lat: p.lat, lng: p.lng }); guardar();
    $('z-nombre').value = $('z-dir').value = ''; pintarAjustes(); refrescarSelects();
  } catch (e) { alert('Sin conexión con el buscador de direcciones.'); }
};
$('btn-tecnico').onclick = () => {
  const n = $('t-nombre').value.trim(); if (!n) return;
  db.tecnicos.push(n); guardar(); $('t-nombre').value = ''; pintarAjustes(); refrescarSelects();
};
$('btn-exportar').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(db)], { type: 'application/json' }));
  a.download = 'turnos-' + fechaISO(new Date()) + '.json'; a.click();
};
$('archivo').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  f.text().then(t => { db = JSON.parse(t); guardar(); pintarAjustes(); refrescarSelects(); alert('Datos cargados.'); });
};

function refrescarSelects() {
  $('tecnico').innerHTML = '<option value="">Sin asignar</option>' + db.tecnicos.map(t => `<option>${t}</option>`).join('');
  $('ag-zona').innerHTML = '<option value="">Todas</option>' + db.zonas.map(z => `<option>${z.nombre}</option>`).join('');
}

// ====== Pestañas ======
document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('active', x === b));
  ['nuevo', 'agenda', 'ajustes'].forEach(t => $('tab-' + t).hidden = t !== b.dataset.tab);
  if (b.dataset.tab === 'agenda') pintarAgenda();
  if (b.dataset.tab === 'ajustes') pintarAjustes();
});
refrescarSelects(); pintarAjustes();
