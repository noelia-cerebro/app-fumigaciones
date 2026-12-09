// MOBAL — lógica pura de agenda (sin pantalla). Se prueba con: node tests/core.test.js
(function (root) {
  const TZ = 'America/Argentina/Buenos_Aires';
  const PASO = 15; // los horarios se ofrecen cada 15 minutos

  const aMin = hhmm => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
  const aHora = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const redondear15 = m => Math.ceil(m / PASO) * PASO;

  // Regla del cliente: inicio anterior + duración + traslado, redondeado hacia arriba al próximo cuarto de hora.
  const proximoHorario = (inicioPrev, dur, traslado) => redondear15(inicioPrev + dur + traslado);

  // Fecha y hora local de Argentina (no depende de la zona del dispositivo).
  function ahoraAR(date) {
    const p = {};
    new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(date || new Date()).forEach(x => { p[x.type] = x.value; });
    return { fecha: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute };
  }
  function sumarDias(f, n) { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  const diaSemana = f => new Date(f + 'T12:00:00Z').getUTCDay();
  // Antes de las 12:00 → agenda de hoy. Desde las 12:00 → agenda de mañana.
  function fechaInicial(date) { const a = ahoraAR(date); return a.min < 720 ? a.fecha : sumarDias(a.fecha, 1); }

  // Estados que ocupan lugar en la agenda
  const OCUPAN = ['pendiente', 'confirmado', 'en_camino', 'realizado'];
  const ocupa = t => OCUPAN.includes(t.estado);

  function distKm(a, b) {
    const R = 6371, r = x => x * Math.PI / 180;
    const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  /**
   * Huecos de un día donde entra un servicio nuevo.
   * activos: [{id, ini, dur}] (minutos desde las 00:00). trasl(idA, idB) → minutos o null si no se pudo calcular.
   * 'nuevo' es el servicio a ubicar; 'inicio' es el punto de partida (solo si usaInicio).
   * Nunca inventa traslados: si falta uno, el hueco queda marcado sinTraslado y sin horarios.
   */
  function candidatosDia({ activos, dur, jornada, bloqueos = [], trasl, usaInicio = false }) {
    const ord = [...activos].sort((a, b) => a.ini - b.ini);
    const out = [];
    for (let i = 0; i <= ord.length; i++) {
      const prev = ord[i - 1] || null, next = ord[i] || null;
      const g = { prevId: prev ? prev.id : null, nextId: next ? next.id : null, valid: [], detour: null, sinTraslado: false, tPrev: 0, tNext: 0 };
      const tPrev = prev ? trasl(prev.id, 'nuevo') : usaInicio ? trasl('inicio', 'nuevo') : 0;
      const tNext = next ? trasl('nuevo', next.id) : 0;
      if (tPrev === null || tNext === null) { g.sinTraslado = true; out.push(g); continue; }
      g.tPrev = tPrev; g.tNext = tNext;
      const low = prev ? proximoHorario(prev.ini, prev.dur, tPrev)
        : usaInicio ? proximoHorario(jornada.ini, 0, tPrev) : redondear15(jornada.ini);
      for (let T = Math.max(low, redondear15(jornada.ini)); T + dur <= jornada.fin; T += PASO) {
        if (next && T + dur + tNext > next.ini) break;
        if (bloqueos.some(b => T < b.fin && T + dur > b.ini)) continue;
        g.valid.push(T);
      }
      if (prev && next) { const d = trasl(prev.id, next.id); g.detour = tPrev + tNext - (d === null ? 0 : d); }
      else if (prev || usaInicio) g.detour = tPrev;
      else if (next) g.detour = tNext;
      out.push(g);
    }
    return out;
  }

  // Avisos al elegir un horario a mano: superposición o traslado imposible.
  function conflictos({ activos, ini, dur, ignorarId, trasl }) {
    const res = [];
    activos.filter(e => e.id !== ignorarId).forEach(e => {
      if (ini < e.ini + e.dur && ini + dur > e.ini) { res.push({ tipo: 'superposicion', con: e.id }); return; }
      if (e.ini + e.dur <= ini) { const t = trasl(e.id, 'nuevo'); if (t !== null && ini < e.ini + e.dur + t) res.push({ tipo: 'traslado', con: e.id, falta: e.ini + e.dur + t - ini }); }
      else { const t = trasl('nuevo', e.id); if (t !== null && ini + dur + t > e.ini) res.push({ tipo: 'traslado', con: e.id, falta: ini + dur + t - e.ini }); }
    });
    return res;
  }

  // Recorrido: suma de traslados en el orden dado. Devuelve null si falta algún dato.
  function totalRecorrido(ids, trasl) {
    let s = 0;
    for (let i = 1; i < ids.length; i++) { const t = trasl(ids[i - 1], ids[i]); if (t === null) return null; s += t; }
    return s;
  }

  // Saldo = valor - cobros vigentes (los anulados no cuentan)
  const cobrado = (turnoId, cobros) => cobros.filter(c => c.turnoId === turnoId && !c.anulado).reduce((s, c) => s + c.monto, 0);

  // n-ésimo día de la semana de un mes (n=1..4, o 5 = último). Devuelve 'YYYY-MM-DD' o null.
  function nesimoDiaDelMes(anio, mes, dow, n) {
    const f = [];
    for (let d = 1; d <= 31; d++) { const dt = new Date(Date.UTC(anio, mes, d, 12)); if (dt.getUTCMonth() !== mes) break; if (dt.getUTCDay() === dow) f.push(dt.toISOString().slice(0, 10)); }
    return n === 5 ? f[f.length - 1] : f[n - 1] || null;
  }

  const api = { TZ, aMin, aHora, redondear15, proximoHorario, ahoraAR, sumarDias, diaSemana, fechaInicial, OCUPAN, ocupa, distKm, candidatosDia, conflictos, totalRecorrido, cobrado, nesimoDiaDelMes };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Core = api;
})(typeof window !== 'undefined' ? window : globalThis);
