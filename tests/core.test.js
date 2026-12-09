const assert = require('assert');
const C = require('../js/core.js');
const m = C.aMin, h = C.aHora;
let n = 0; const ok = (nombre, fn) => { fn(); n++; console.log('✔', nombre); };

ok('Ejemplo 1: 15:00 + 30 + traslado 5 → 15:45', () => assert.equal(h(C.proximoHorario(m('15:00'), 30, 5)), '15:45'));
ok('Ejemplo 2: 15:00 + 25 + 5 → 15:30', () => assert.equal(h(C.proximoHorario(m('15:00'), 25, 5)), '15:30'));
ok('Ejemplo 3: 15:00 + 25 + 12 → 15:45', () => assert.equal(h(C.proximoHorario(m('15:00'), 25, 12)), '15:45'));
ok('Ejemplo 4: 15:00 + 30 + 20 → 16:00', () => assert.equal(h(C.proximoHorario(m('15:00'), 30, 20)), '16:00'));
ok('Redondeo 15:30→15:30, 15:35→15:45, 15:37→15:45, 15:50→16:00', () => {
  assert.equal(h(C.redondear15(m('15:30'))), '15:30'); assert.equal(h(C.redondear15(m('15:35'))), '15:45');
  assert.equal(h(C.redondear15(m('15:37'))), '15:45'); assert.equal(h(C.redondear15(m('15:50'))), '16:00');
});
ok('Regla 12:00 Argentina: 11:59 → hoy, 12:00 → mañana', () => {
  // Argentina es UTC-3: 14:59Z = 11:59 ; 15:00Z = 12:00
  assert.equal(C.fechaInicial(new Date('2026-12-04T14:59:00Z')), '2026-12-04');
  assert.equal(C.fechaInicial(new Date('2026-12-04T15:00:00Z')), '2026-12-05');
  assert.equal(C.fechaInicial(new Date('2026-12-04T02:30:00Z')), '2026-12-04'); // 23:30 del día 3 en Argentina → mañana = 4
});
const jornada = { ini: m('08:00'), fin: m('18:00') };
ok('Prueba 2: servicio 15:00 (30 min), traslado 5 → primer horario libre 15:45', () => {
  const g = C.candidatosDia({ activos: [{ id: 'a', ini: m('15:00'), dur: 30 }], dur: 25, jornada, trasl: () => 5 });
  const despues = g.find(x => x.prevId === 'a');
  assert.equal(h(despues.valid[0]), '15:45');
});
ok('No ofrece horarios que se superponen ni imposibles', () => {
  const act = [{ id: 'a', ini: m('15:00'), dur: 30 }, { id: 'b', ini: m('16:00'), dur: 30 }];
  const g = C.candidatosDia({ activos: act, dur: 25, jornada, trasl: () => 10 });
  const medio = g.find(x => x.prevId === 'a' && x.nextId === 'b');
  // sale 15:30 +10 → 15:40 → 15:45; termina 16:10 + 10 traslado a b = 16:20 > 16:00 → no entra
  assert.deepEqual(medio.valid, []);
});
ok('Sin traslado calculado: no inventa horarios', () => {
  const g = C.candidatosDia({ activos: [{ id: 'a', ini: m('15:00'), dur: 30 }], dur: 25, jornada, trasl: () => null });
  assert.ok(g.every(x => x.sinTraslado && x.valid.length === 0));
});
ok('Bloque de descanso se respeta', () => {
  const g = C.candidatosDia({ activos: [], dur: 25, jornada, bloqueos: [{ ini: m('12:00'), fin: m('13:00') }], trasl: () => 0 });
  const v = g[0].valid; assert.ok(!v.includes(m('12:00')) && !v.includes(m('11:45')) && v.includes(m('13:00')) && v.includes(m('11:30')));
});
ok('Conflicto: superposición y traslado insuficiente', () => {
  const act = [{ id: 'a', ini: m('15:00'), dur: 30 }];
  assert.equal(C.conflictos({ activos: act, ini: m('15:20'), dur: 25, trasl: () => 5 })[0].tipo, 'superposicion');
  assert.equal(C.conflictos({ activos: act, ini: m('15:32'), dur: 25, trasl: () => 5 })[0].tipo, 'traslado');
  assert.equal(C.conflictos({ activos: act, ini: m('15:45'), dur: 25, trasl: () => 5 }).length, 0);
});
ok('Cancelado y a reprogramar liberan el horario', () => {
  assert.equal(C.ocupa({ estado: 'cancelado' }), false); assert.equal(C.ocupa({ estado: 'reprogramar' }), false);
  assert.equal(C.ocupa({ estado: 'realizado' }), true);
});
ok('Pago parcial actualiza saldo; anulado no cuenta', () => {
  const cobros = [{ turnoId: 1, monto: 20000 }, { turnoId: 1, monto: 5000, anulado: true }, { turnoId: 2, monto: 9 }];
  assert.equal(50000 - C.cobrado(1, cobros), 30000);
});
ok('Primer viernes del mes (diciembre 2026 → 04/12)', () => assert.equal(C.nesimoDiaDelMes(2026, 11, 5, 1), '2026-12-04'));
ok('Cercanía: dos puntos a ~1 km', () => { const d = C.distKm({ lat: -32.9468, lng: -60.6393 }, { lat: -32.9468, lng: -60.6280 }); assert.ok(d > 0.9 && d < 1.2); });
console.log(`\n${n} pruebas OK`);
