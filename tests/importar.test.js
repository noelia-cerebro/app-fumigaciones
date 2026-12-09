// Datos de prueba inventados que imitan los formatos de la planilla real (no hay datos de clientes acá).
const assert = require('assert'); const I = require('../js/importar.js');
let n = 0; const ok = (t, f) => { f(); n++; console.log('✔', t); };
const h = I.parseHora, m = I.parseFecha;
ok('Horas: 16:30, 4:00 PM, 14,00, 15,30, 17 hs, 8:00/8:15, 10/10,30, 10:00:00 a.m.', () => {
  assert.equal(h('16:30'), 990); assert.equal(h('4:00 PM'), 960); assert.equal(h('14,00'), 840); assert.equal(h('15,30'), 930);
  assert.equal(h('17 hs '), 1020); assert.equal(h('8:00/8:15'), 480); assert.equal(h('10/10,30'), 600); assert.equal(h('10:00:00 a.m.'), 600); assert.equal(h('8,30'), 510); assert.equal(h('13,50 puntual'), 830); assert.equal(h('A coordinar'), null); assert.equal(h('Un lunes'), null);
});
ok('Horas inválidas o "Certificado" → null', () => { assert.equal(h(''), null); assert.equal(h('Certificado '), null); assert.equal(h('mañana'), null); });
ok('Fechas: 28-04-2026, 28/04/2026, 4/7/26, 1/5/2026', () => {
  assert.equal(m('28-04-2026'), '2026-04-28'); assert.equal(m('28/04/2026'), '2026-04-28'); assert.equal(m('04/07/26'), '2026-07-04'); assert.equal(m('1/5/2026'), '2026-05-01'); assert.equal(m('31/04/2026'), null); assert.equal(m(''), null);
});
ok('Teléfonos: marcas invisibles, +54 9, contacto entre paréntesis, texto sin números', () => {
  assert.equal(I.parseTel('‪+54 9 3416 94‑7881‬').tel.replace(/\D/g, ''), '5493416947881');
  assert.deepEqual(I.parseTel('341-6282916 (Jorgelina)'), { tel: '341-6282916', contacto: 'Jorgelina' });
  assert.equal(I.parseTel('Solo certificado gratis').tel, '');
  assert.equal(I.telClave('+54 9 3416 94-7881'), I.telClave('3416947881'));
});
ok('Precios: $50,000.00 / $60,000 / vacío', () => { assert.equal(I.parsePrecio(' $50,000.00'), 50000); assert.equal(I.parsePrecio('$60,000'), 60000); assert.equal(I.parsePrecio(''), 0); });
ok('Direcciones: calle y altura, calles con número, resto', () => {
  assert.deepEqual([I.parseDireccion('Frías 823').calle, I.parseDireccion('Frías 823').altura], ['Frías', '823']);
  const a = I.parseDireccion('Palliere 2329 28/9 1a'); assert.equal(a.calle, 'Palliere'); assert.equal(a.altura, '2329'); assert.equal(a.resto, '28/9 1a');
  const b = I.parseDireccion('Calle 1825 N°6423'); assert.equal(b.calle, 'Calle 1825'); assert.equal(b.altura, '6423');
  const c = I.parseDireccion('Calle 1849 - 6793'); assert.equal(c.calle, 'Calle 1849'); assert.equal(c.altura, '6793');
  const d = I.parseDireccion('Av. San Martin 2666'); assert.equal(d.calle, 'Av. San Martin'); assert.equal(d.altura, '2666');
  assert.equal(I.parseDireccion('Perú 2185 (reja negra)').ref, 'reja negra');
});
ok('Zonas y localidades', () => {
  assert.equal(I.zonaCanonica('Rosario Zona Sur'), 'Sur'); assert.equal(I.zonaCanonica(' sur'), 'Sur'); assert.equal(I.zonaCanonica('V.G.G'), 'VGG'); assert.equal(I.zonaCanonica('Vgg '), 'VGG'); assert.equal(I.zonaCanonica('ROSARIO OESTE'), 'Oeste');
  const cfg = { localidades: ['Rosario'] }; assert.equal(I.localidadDe('Roldán', cfg), 'Roldán'); assert.equal(I.localidadDe('V.G.G', cfg), 'Villa Gobernador Gálvez'); assert.equal(I.localidadDe('Sur', cfg), 'Rosario');
});
ok('Estados', () => { assert.equal(I.mapEstado('COBRADO'), 'realizado'); assert.equal(I.mapEstado('REPROGRAMADO'), 'reprogramar'); assert.equal(I.mapEstado(''), 'pendiente'); assert.equal(I.mapEstado('???'), null); });

const cab = ['FECHA', 'HORA', 'TIPO', 'LUGAR', 'CLIENTE', 'TELÉFONO', 'TELÉFONO SECUNDARIO', 'DIRECCIÓN', 'ZONA', 'TRATAMIENTO', 'M2', 'PRECIO', 'FORMA DE PAGO', 'FACTURA', 'ESTADO', 'OBSERVACIONES', 'PAGADO'];
const hoja = { nombre: 'PRUEBA', filas: [cab,
  ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''],
  ['01/06/2026', '15:30', 'PARTICULAR', 'CASA', 'Ana Prueba', '341-1111111', '', 'Calle Falsa 123', 'Sur ', 'CUCARACHAS', '', '$50,000.00', 'EFECTIVO', 'NO', 'COBRADO', '', '$50,000'],
  ['02/06/2026', '14,00', 'PARTICULAR', 'CASA', 'Ana Prueba', '341-1111111', '', 'Calle Falsa 123', 'Sur', 'REFUERZO', '', '$35,000.00', 'INDEFINIDO', 'NO', 'CONFIRMADO', '', ''],
  ['03/06/2026', '', 'PARTICULAR', 'CASA', 'Beto Prueba', '341-2222222', '', 'Otra 45', 'Oeste', 'DESRATIZACIÓN', '', '', 'EFECTIVO', 'NO', 'CANCELADO', 'No contestó', ''],
  ['04/06/2026', 'Certificado', 'NEGOCIO', 'LOCAL', 'Verdulería Prueba', '', '', '', '', '', '', '', '', '', '', 'Certificado Digital', ''],
  ['07/06/2026', '', 'PARTICULAR', 'CASA', '', '', '', '', '', 'DESRATIZACIÓN', '', '', 'EFECTIVO', 'NO', 'PENDIENTE', '', ''],
  ['05/06/2026', '10/10,30', 'NEGOCIO', 'LOCAL', 'Carlos Prueba', '+54 9 3412 22-3333', '', 'Calle 1825 N°6423', 'V.G.G', 'FUMIGACIÓN COMPLETA', '250', '$60,000', 'TRANSFERENCIA', 'SI', 'CONFIRMADO', 'Plan mensual', ''],
  ['02/06/2026', '14,00', 'PARTICULAR', 'CASA', 'Ana Prueba', '341-1111111', '', 'Calle Falsa 123', 'Sur', 'REFUERZO', '', '$35,000.00', 'INDEFINIDO', 'NO', 'CONFIRMADO', '', ''],
] };
const hojaNov = { nombre: 'SIN-TITULO-HORA', filas: [['FECHA', '', 'TIPO', 'LUGAR', 'CLIENTE', 'TELÉFONO', 'DIRECCIÓN', 'ZONA', 'TRATAMIENTO', 'PRECIO', 'OBSERVACIONES', 'PAGADO'], ['02/11/2026', '8,30', 'PARTICULAR', 'CASA', 'Dani Prueba', '3413000000', 'Rosa 100', 'Norte', 'PULGAS', '$50,000', '', '']] };
ok('Importación completa: omitidas, clientes, cobros, duplicados', () => {
  const r = I.leerHojas([hoja, hojaNov]);
  assert.equal(r.rows.length, 6); // 5 válidas + la repetida (se descarta después) + noviembre (hora sin título)
  assert.ok(r.omitidas.some(o => /certificado/i.test(o.motivo)) && r.omitidas.some(o => /nombre/.test(o.motivo)));
  let k = 0; const p = I.construir(r.rows, { clientes: [], turnos: [] }, { localidades: ['Rosario'], provincia: 'Santa Fe' }, () => 'id' + (k++), 25, 480);
  assert.equal(p.clientes.length, 4); assert.equal(p.turnos.length, 5); assert.equal(p.av.repetidos, 1);
  const ana = p.clientes.find(c => c.nombre === 'Ana Prueba'); assert.equal(ana.dirs.length, 1);
  assert.equal(p.cobros.length, 1); assert.equal(p.cobros[0].monto, 50000);
  const canc = p.turnos.find(t => t.estado === 'cancelado'); assert.equal(canc.horaSinDefinir, true);
  const nov = p.turnos.find(t => t.fecha === '2026-11-02'); assert.equal(nov.ini, 510);
  const vgg = p.turnos.find(t => t.plan === 'Mensual'); assert.equal(vgg.ini, 600); assert.equal(vgg.factura, true);
  assert.equal(p.clientes.find(c => c.nombre === 'Carlos Prueba').dirs[0].localidad, 'Villa Gobernador Gálvez');
});
ok('Reimportar la misma planilla no duplica', () => {
  const r = I.leerHojas([hoja]); let k = 0; const uid = () => 'x' + (k++), cfg = { localidades: ['Rosario'] };
  const p1 = I.construir(r.rows, { clientes: [], turnos: [] }, cfg, uid, 25, 480);
  const p2 = I.construir(r.rows, { clientes: p1.clientes, turnos: p1.turnos }, cfg, uid, 25, 480);
  assert.equal(p2.turnos.length, 0); assert.equal(p2.clientes.length, 0);
});
console.log(`\n${n} pruebas OK`);
