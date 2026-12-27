// MOBAL — configuración, datos de demostración y arranque
(function () {
  const M = window.M, C = M.C, esc = M.esc;
  const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

  // ================= CONFIGURACIÓN =================
  M.vistas.configuracion = () => {
    const c = M.db.config, i = c.inicio || {};
    return `<h2>Configuración</h2>
    <form data-form="config" class="tarjeta"><div class="sec" style="margin-top:0">Negocio</div>
      <div class="fila"><label>Nombre comercial<input name="nombre" value="${esc(c.nombre)}"></label><label>Teléfono<input name="tel" value="${esc(c.tel)}"></label><label>WhatsApp<input name="wa" value="${esc(c.wa)}"></label></div>
      <div class="fila"><label>Correo<input name="mail" value="${esc(c.mail)}"></label><label>Dirección comercial<input name="dir" value="${esc(c.dir)}"></label></div>
      <div class="fila"><label>Localidades de cobertura (separadas por coma)<input name="localidades" value="${esc(c.localidades.join(', '))}"></label><label>Provincia<input name="provincia" value="${esc(c.provincia)}"></label></div>
      <div class="sec">Jornada</div>
      <div class="fila"><label>Desde<input type="time" name="ini" value="${c.ini}"></label><label>Hasta<input type="time" name="fin" value="${c.fin}"></label><label>Duración habitual (20 a 30 min)<input type="number" name="dur" min="20" max="30" value="${c.dur}"></label></div>
      <div class="fila">${DIAS.map((d, k) => `<label style="flex-direction:row;gap:5px;flex:0 0 auto"><input type="checkbox" name="d${k}" ${c.dias.includes(k) ? 'checked' : ''} style="width:auto;min-height:0">${d}</label>`).join('')}</div>
      <div class="mut">Zona horaria fija: ${C.TZ}. Horarios ofrecidos cada 15 minutos.</div>
      <div class="sec">Punto de partida del recorrido</div>
      <div class="fila"><label>Dirección (calle, altura, localidad)<input name="iniTexto" value="${esc(i.texto)}"></label></div>
      <div class="mut">${i.lat != null ? 'Localizado.' : 'Sin localizar.'} Al guardar se intenta localizar. Podés cambiarlo cuando el recorrido salga de otro lugar.</div>
      <div class="fila" style="margin-top:6px"><label>Latitud (opcional)<input name="iniLat" value="${i.lat != null ? i.lat : ''}"></label><label>Longitud (opcional)<input name="iniLng" value="${i.lng != null ? i.lng : ''}"></label></div>
      <div class="sec">Traslado manual de respaldo</div>
      <label>Minutos (se usa solo si no se puede calcular la ruta; queda marcado como estimado)<input type="number" name="trasl" min="0" value="${c.trasladoManual != null ? c.trasladoManual : ''}"></label>
      <button class="btn p" style="margin-top:12px">Guardar configuración</button></form>
    <div class="sec">Horarios bloqueados (descansos)</div>
    ${c.bloqueos.map((b, k) => `<div class="tarjeta cabecera-dia"><span>${b.ini} a ${b.fin} todos los días</span><button class="btn s r" data-act="quitarBloqueo" data-k="${k}">Quitar</button></div>`).join('') || '<div class="mut">Sin bloques.</div>'}
    <form data-form="bloqueo" class="fila" style="margin-top:6px"><label>Desde<input type="time" name="ini" required></label><label>Hasta<input type="time" name="fin" required></label><button class="btn fijo">Agregar bloque</button></form>
    <div class="sec">Tarifas</div><div class="mut">Los campos vacíos significan “cualquiera”. Los precios de turnos ya guardados no cambian si modificás una tarifa.</div>
    ${M.db.tarifas.map((t, k) => `<div class="tarjeta cabecera-dia"><span>${esc([t.servicio, t.inmueble, t.tipoCliente, t.zona, t.localidad].filter(Boolean).join(' · ') || 'General')} — efectivo ${M.money(t.efectivo)}${t.transferencia ? ' · transferencia ' + M.money(t.transferencia) : ''}</span><button class="btn s r" data-act="quitarTarifa" data-k="${k}">Quitar</button></div>`).join('')}
    <form data-form="tarifa" class="tarjeta"><div class="fila"><label>Servicio<select name="servicio"><option value="">Cualquiera</option><option>Fumigación</option><option>Desinfección</option><option>Desratización</option><option>Otro</option></select></label><label>Inmueble<select name="inmueble"><option value="">Cualquiera</option><option>Departamento</option><option>Casa</option><option>Local</option><option>Oficina</option><option>Otro</option></select></label><label>Cliente<select name="tipoCliente"><option value="">Cualquiera</option><option>Particular</option><option>Empresa</option><option>Institución</option></select></label></div>
    <div class="fila"><label>Zona<input name="zona"></label><label>Localidad<input name="localidad"></label><label>Precio efectivo ($)<input type="number" name="efectivo" min="0" required></label><label>Precio transferencia ($)<input type="number" name="transferencia" min="0"></label></div><button class="btn" style="margin-top:8px">Agregar tarifa</button></form>
    <div class="sec">Mensajes de WhatsApp</div><div class="mut">Variables: {nombre} {fecha} {hora} {direccion}</div>
    <form data-form="plantillas" class="tarjeta">${Object.keys(M.NOMBRES_PLANTILLA).map(k => `<label>${M.NOMBRES_PLANTILLA[k]}<textarea name="${k}">${esc(c.plantillas[k])}</textarea></label>`).join('')}<button class="btn p" style="margin-top:8px">Guardar mensajes</button></form>
    <div class="sec">Importar planilla</div><div class="mut">Descargá tu planilla de Google Sheets como Excel (Archivo → Descargar → .xlsx) y elegí el archivo. Lee todas las hojas y te muestra un resumen antes de importar.</div><div class="acciones" style="margin:8px 0"><label class="btn" style="flex-direction:row">Importar planilla (Excel o CSV)<input type="file" id="imp-xlsx" accept=".xlsx,.xls,.csv" style="display:none"></label><button class="btn" data-act="localizarTodo">Localizar direcciones pendientes</button><button class="btn r" data-act="deshacerImport">Deshacer última importación</button></div><div id="loc-prog" class="mut"></div>
    <div class="sec">Datos</div>
    <div class="acciones"><button class="btn p" data-act="enviarCopia">Enviar copia por WhatsApp</button><button class="btn" data-act="exportar">Descargar copia de seguridad</button><label class="btn" style="flex-direction:row">Cargar copia<input type="file" id="imp" accept=".json" style="display:none"></label><button class="btn" data-act="cargarDemo">Cargar datos de demostración</button><button class="btn r" data-act="borrarDemo">Borrar datos de demostración</button><button class="btn r" data-act="borrarTodo">Borrar todo</button></div>
    <div class="mut" style="margin-top:6px">Los datos de demostración llevan la etiqueta DEMO y se borran sin tocar los reales.</div>`;
  };
  M.post.configuracion = () => { const i = M.$('#imp'); if (i) i.onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(async t => { try { const d = JSON.parse(t); if (!d.config || !d.clientes) throw 0; if (!(await M.confirmar(`Esta copia trae ${d.clientes.length} clientes y ${(d.turnos || []).length} turnos. <b>Reemplaza todo lo que hay hoy en este celu.</b> ¿Cargarla?`, 'Cargar copia'))) { e.target.value = ''; return; } M.reemplazarDb(d); M.render(); M.toast('Copia cargada.'); } catch (x) { M.toast('El archivo no es una copia válida.', true); } }); }; };
  M.forms.config = async fd => {
    const c = M.db.config, dias = [0, 1, 2, 3, 4, 5, 6].filter(k => fd.has('d' + k)), dur = +fd.get('dur');
    if (dur < 20 || dur > 30) return M.toast('La duración debe estar entre 20 y 30 minutos.', true);
    if (C.aMin(fd.get('fin')) <= C.aMin(fd.get('ini'))) return M.toast('La jornada termina antes de empezar.', true);
    Object.assign(c, { nombre: fd.get('nombre'), tel: fd.get('tel'), wa: fd.get('wa'), mail: fd.get('mail'), dir: fd.get('dir'), localidades: String(fd.get('localidades')).split(',').map(s => s.trim()).filter(Boolean), provincia: fd.get('provincia'), ini: fd.get('ini'), fin: fd.get('fin'), dur, dias, trasladoManual: fd.get('trasl') === '' ? null : +fd.get('trasl') });
    const texto = String(fd.get('iniTexto')).trim(), lat = parseFloat(String(fd.get('iniLat')).replace(',', '.')), lng = parseFloat(String(fd.get('iniLng')).replace(',', '.'));
    c.inicio = { texto, lat: null, lng: null };
    if (!isNaN(lat) && !isNaN(lng)) { c.inicio.lat = lat; c.inicio.lng = lng; }
    else if (texto) { try { const m = texto.match(/^(.*?)\s+(\d+)\s*,?\s*(.*)$/), r = await M.localizar(m ? { calle: m[1], altura: m[2], localidad: m[3] || c.localidades[0], provincia: c.provincia } : { calle: texto, localidad: c.localidades[0], provincia: c.provincia }); if (r) { c.inicio.lat = r.lat; c.inicio.lng = r.lng; } else M.toast('No se encontró el punto de partida. Cargá las coordenadas a mano.', true); } catch (e) { M.toast('El servicio de direcciones no está disponible.', true); } }
    M.log('Configuración guardada'); M.guardar(); M.render(); M.toast('Configuración guardada.');
  };
  M.forms.bloqueo = fd => { if (C.aMin(fd.get('fin')) <= C.aMin(fd.get('ini'))) return M.toast('El bloque termina antes de empezar.', true); M.db.config.bloqueos.push({ ini: fd.get('ini'), fin: fd.get('fin') }); M.guardar(); M.render(); };
  M.acts.quitarBloqueo = b => { M.db.config.bloqueos.splice(+b.k, 1); M.guardar(); M.render(); };
  M.forms.tarifa = fd => { M.db.tarifas.push({ servicio: fd.get('servicio'), inmueble: fd.get('inmueble'), tipoCliente: fd.get('tipoCliente'), zona: fd.get('zona'), localidad: fd.get('localidad'), efectivo: +fd.get('efectivo'), transferencia: +fd.get('transferencia') || 0 }); M.guardar(); M.render(); };
  M.acts.quitarTarifa = b => { M.db.tarifas.splice(+b.k, 1); M.guardar(); M.render(); };
  M.forms.plantillas = fd => { Object.keys(M.NOMBRES_PLANTILLA).forEach(k => { M.db.config.plantillas[k] = fd.get(k); }); M.guardar(); M.toast('Mensajes guardados.'); };
  // Manda la copia por WhatsApp (u otra app) como archivo, sin pasar por ningún servidor.
  M.acts.enviarCopia = async () => {
    const archivo = new File([JSON.stringify(M.db)], 'mobal-copia-' + M.hoy() + '.json', { type: 'application/json' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [archivo] })) { await navigator.share({ files: [archivo], title: 'Copia MOBAL' }); return M.toast('Listo. Mandalo por un chat privado.'); }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    M.toast('Este navegador no puede enviar archivos. Se descarga la copia: mandala a mano.', true); M.acts.exportar();
  };
  M.acts.exportar = async () => {
    const json = JSON.stringify(M.db);
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = 'mobal-copia-' + M.hoy() + '.json'; a.click(); } catch (e) { }
    try { await navigator.clipboard.writeText(json); M.toast('Copia descargada y copiada al portapapeles.'); } catch (e) { M.toast('Copia descargada.'); }
  };
  M.acts.borrarTodo = async () => { if (await M.confirmar('Esto borra TODOS los datos de este navegador (clientes, turnos, cobros). ¿Seguro? Descargá antes una copia.', 'Borrar todo')) { M.vaciarDb(); M.render(); M.toast('Datos borrados.'); } };
  M.acts.borrarDemo = async () => {
    if (!(await M.confirmar('Se borran solo los registros con la etiqueta DEMO.', 'Borrar demo'))) return;
    const d = M.db; d.clientes = d.clientes.filter(x => !x.demo); d.turnos = d.turnos.filter(x => !x.demo); d.cobros = d.cobros.filter(x => !x.demo); d.empleados = d.empleados.filter(x => !x.demo); d.planes = d.planes.filter(x => !x.demo);
    M.sesion.verComo = null; M.guardar(); M.render(); M.toast('Datos de demostración borrados.');
  };
  M.acts.cargarDemo = () => {
    const d = M.db; if (d.clientes.some(c => c.demo)) return M.toast('Ya hay datos de demostración cargados.', true);
    // Coordenadas aproximadas de Rosario, solo para la demostración
    const zonas = { Centro: [-32.9468, -60.6393], Centro2: [-32.9442, -60.6350], Sur: [-32.9876, -60.6603], Norte: [-32.906, -60.674], Oeste: [-32.95, -60.71] };
    const mk = (n, zona, z, calle, alt, depto) => ({ id: M.uid(), nombre: 'Cliente Demo ' + n, tipo: 'Particular', tel: '341000000' + n, tel2: '', email: '', empresa: '', contacto: '', obs: n === 1 ? 'Tiene mascotas. Avisar antes de llegar.' : '', demo: true, dirs: [{ id: M.uid(), calle, altura: alt, torre: '', piso: '', depto: depto || '', barrio: zona, zona, localidad: 'Rosario', provincia: 'Santa Fe', ref: '', lat: z[0], lng: z[1], verif: 'verificada' }] });
    const cl = [mk(1, 'Centro', zonas.Centro, 'Calle Demo', '1000', '2B'), mk(2, 'Sur', zonas.Sur, 'Calle Demo', '2000'), mk(3, 'Norte', zonas.Norte, 'Calle Demo', '3000'), mk(4, 'Centro', zonas.Centro2, 'Calle Demo', '1100'), mk(5, 'Oeste', zonas.Oeste, 'Calle Demo', '5000')];
    d.clientes.push(...cl);
    d.empleados.push({ id: 'demo-emp1', nombre: 'Empleado Demo', tel: '', permisos: { finanzas: false, agendar: false }, demo: true });
    let f = M.est.fecha; while (!d.config.dias.includes(C.diaSemana(f))) f = C.sumarDias(f, 1);
    const t = (c, hora, estado, plaga, valor, emp) => ({ id: M.uid(), clienteId: c.id, dirId: c.dirs[0].id, fecha: f, ini: C.aMin(hora), dur: d.config.dur, plaga, servicio: 'Fumigación', inmueble: 'Departamento', plan: 'Servicio único', obs: '', valor, estado, empleadoId: emp || '', demo: true, creado: { por: 'Demo', cuando: new Date().toISOString() }, historial: [] });
    const ts = [t(cl[0], '08:00', 'confirmado', 'Cucarachas', 50000, 'demo-emp1'), t(cl[3], '09:00', 'pendiente', 'Cucarachas', 45000), t(cl[1], '10:30', 'pendiente', 'Hormigas', 45000), t(cl[2], '12:00', 'confirmado', 'Roedores', 60000)];
    d.turnos.push(...ts);
    const ayer = C.sumarDias(M.hoy(), -1), pasado = Object.assign(t(cl[4], '16:00', 'realizado', 'Pulgas', 40000), { fecha: ayer, finalizado: new Date().toISOString() });
    d.turnos.push(pasado);
    d.cobros.push({ id: M.uid(), turnoId: pasado.id, clienteId: cl[4].id, monto: 15000, medio: 'Efectivo', fecha: ayer, obs: 'Pago parcial (demo)', por: 'Demo', demo: true });
    M.log('Datos de demostración cargados'); M.guardar(); M.render(); M.toast('Datos de demostración cargados (etiqueta DEMO).');
  };

  // ================= ARRANQUE =================
  // Lo único que puede hacer un empleado: cobrar, cancelar, moverse por la agenda y usar el mapa. Nada de modificar.
  const EMPLEADO_ACTS = ['cobrado', 'cobradoOk', 'gpsAviso', 'navElegir', 'actualizarApp', 'cancelar', 'cerrar', 'si', 'no', 'agMover', 'agHoy', 'agModo', 'agDia', 'agLista', 'volverAdmin', 'recIniciar', 'recFin', 'recCobrar'];
  const FORMS_EMPLEADO = ['cancelar'];
  document.addEventListener('click', e => {
    if (e.target.id === 'modal') return M.cerrar();
    const b = e.target.closest('[data-act]'); if (!b) return;
    if (!M.esAdmin() && !EMPLEADO_ACTS.includes(b.dataset.act)) { M.toast('Solo el administrador puede hacer esto.', true); return; }
    const f = M.acts[b.dataset.act]; if (f) f(b.dataset, b, e);
  });
  document.addEventListener('change', e => { const s = e.target.closest('[data-chg]'); if (s && M.chg[s.dataset.chg] && (M.esAdmin() || s.dataset.chg === 'filtro')) M.chg[s.dataset.chg](s); });
  document.addEventListener('submit', e => { const f = e.target.closest('[data-form]'); if (!f) return; e.preventDefault(); if (!M.esAdmin() && !FORMS_EMPLEADO.includes(f.dataset.form)) return M.toast('Solo el administrador puede hacer esto.', true); if (M.forms[f.dataset.form]) M.forms[f.dataset.form](new FormData(f), f); });
  window.addEventListener('hashchange', M.render);
  // Aviso cuando se mira como empleado
  const rend = M.render; M.render = () => { rend(); if (M.sesion.verComo) M.$('#vista').insertAdjacentHTML('afterbegin', `<div class="aviso">Estás viendo la app como ${esc(M.quien())}. <button class="btn s" data-act="volverAdmin">Volver a administrador</button></div>`); };
  M.render();
})();
