(() => {
  'use strict';

  if (!Api.exigirSesion('administrador')) return;

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const normalizar = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const esc = Api.esc;

  let periodos = [];
  let asignaturas = [];
  let secciones = [];
  let carreras = [];
  let estudiantes = [];
  let ventanas = [];
  let reporte = { resumen: { totalSecciones: 0, seccionesLlenas: 0, totalMatriculados: 0 }, secciones: [] };

  const estaLlena = (s) => s.matriculados >= s.cupoMaximo;
  const periodoAbierto = () => periodos.find((p) => p.estado === 'abierto');

  const mostrarToast = (mensaje, tipo = 'success') => {
    const el = document.createElement('div');
    el.className = `toast align-items-center text-bg-${tipo} border-0`;
    el.setAttribute('role', 'status');
    el.innerHTML = '<div class="d-flex"><div class="toast-body"></div>' +
      '<button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Cerrar"></button></div>';
    el.querySelector('.toast-body').textContent = mensaje;
    $('#toastZone').appendChild(el);
    el.addEventListener('hidden.bs.toast', () => el.remove());
    new bootstrap.Toast(el, { delay: 3500 }).show();
  };

  const modalConfirm = bootstrap.Modal.getOrCreateInstance($('#modalConfirm'));
  let accionPendiente = null;
  const confirmar = (titulo, texto, textoBoton, accion) => {
    $('#confTitulo').textContent = titulo;
    $('#confTexto').textContent = texto;
    $('#confBoton').textContent = textoBoton;
    accionPendiente = accion;
    modalConfirm.show();
  };
  $('#confBoton').addEventListener('click', () => {
    modalConfirm.hide();
    if (accionPendiente) accionPendiente();
    accionPendiente = null;
  });

  const invalidar = (campo, mensaje) => {
    campo.classList.add('is-invalid');
    if (mensaje) campo.parentElement.querySelector('.invalid-feedback').textContent = mensaje;
    return false;
  };
  const limpiarValidacion = (form) => $$('.is-invalid', form).forEach((c) => c.classList.remove('is-invalid'));
  const campoVacio = (campo, mensaje) => (campo.value.trim() ? true : invalidar(campo, mensaje));

  const ejecutar = async (peticion, mensajeOk) => {
    try {
      await peticion();
      await cargarTodo();
      if (mensajeOk) mostrarToast(mensajeOk);
      return true;
    } catch (error) {
      mostrarToast(error.message, 'danger');
      return false;
    }
  };

  const cerrarSidebar = () => document.body.classList.remove('sidebar-open');
  $('#btnSidebar').addEventListener('click', () => document.body.classList.toggle('sidebar-open'));
  $('#sidebarBackdrop').addEventListener('click', cerrarSidebar);

  const enlaces = $$('#sidebarNav [data-bs-toggle="pill"]');
  const irAVista = (nombre) => {
    const enlace = enlaces.find((a) => a.getAttribute('href') === `#${nombre}`);
    if (enlace) bootstrap.Tab.getOrCreateInstance(enlace).show();
  };

  enlaces.forEach((enlace) => {
    enlace.addEventListener('shown.bs.tab', () => {
      $('#crumb').textContent = enlace.dataset.title;
      history.replaceState(null, '', enlace.getAttribute('href'));
      cerrarSidebar();
      window.scrollTo({ top: 0 });
    });
  });

  $$('[data-goto]').forEach((btn) => btn.addEventListener('click', () => irAVista(btn.dataset.goto)));
  window.addEventListener('hashchange', () => irAVista(location.hash.slice(1)));
  if (location.hash) irAVista(location.hash.slice(1));

  const renderKpis = () => {
    const kpis = {
      estudiantes: estudiantes.length,
      asignaturas: asignaturas.length,
      secciones: secciones.length,
      matriculas: estudiantes.filter((e) => e.matricula && e.matricula.estado === 'activa').length
    };
    $$('[data-kpi]').forEach((el) => { el.textContent = kpis[el.dataset.kpi].toLocaleString('en-US'); });
  };

  const actualizarPeriodoActivo = () => {
    const activo = periodoAbierto();
    $('#pillPeriodo').textContent = activo ? activo.nombre : 'Sin periodo abierto';
    $('#subResumen').textContent = activo
      ? `Estado de la matricula del ${activo.nombre}`
      : 'No hay un periodo con matricula abierta';
    $('#subEstudiantes').textContent = activo
      ? `Consulta estudiantes y su matricula del ${activo.nombre}.`
      : 'No hay un periodo con matricula abierta.';
    $('#subReportes').textContent = activo
      ? `Ocupacion y demanda del ${activo.nombre}.`
      : 'No hay un periodo con matricula abierta.';
    $('#maxCreditos').value = activo ? activo.maxCreditos : 18;
  };

  const renderPeriodos = () => {
    const estados = { abierto: ['pill-ok', 'Abierto'], cerrado: ['pill-muted', 'Cerrado'], borrador: ['pill-info', 'Borrador'] };
    $('#tablaPeriodos').innerHTML = periodos.map((p) => `
      <tr>
        <td><strong>${esc(p.nombre)}</strong></td><td>${esc(Api.fmtFecha(p.inicioMatricula))}</td><td>${esc(Api.fmtFecha(p.finMatricula))}</td><td>${esc(Api.fmtFecha(p.fechaLimiteRetiro))}</td>
        <td><span class="pill ${estados[p.estado][0]}">${estados[p.estado][1]}</span></td>
        <td><button type="button" class="link-action ${p.estado === 'abierto' ? 'danger' : ''}" data-periodo="${esc(p._id)}">${p.estado === 'abierto' ? 'Cerrar matricula' : 'Abrir matricula'}</button></td>
      </tr>`).join('') ||
      '<tr><td colspan="6"><div class="small text-muted-ui py-3">Todavía no hay períodos creados.</div></td></tr>';
    actualizarPeriodoActivo();
  };

  const renderAsignaturas = () => {
    const texto = normalizar($('#buscarAsig').value.trim());
    const filas = asignaturas.filter((a) => normalizar(`${a.codigo} ${a.nombre}`).includes(texto));
    $('#tablaAsignaturas').innerHTML = filas.map((a) => {
      const activa = a.estado === 'activo';
      const prereq = a.prerrequisitosIds.map((p) => p.codigo).join(', ');
      return `
      <tr class="${activa ? '' : 'row-inactive'}">
        <td><strong>${esc(a.codigo)}</strong></td><td>${esc(a.nombre)}</td><td>${a.creditos}</td><td>${esc(prereq || 'Ninguno')}</td>
        <td><span class="pill ${activa ? 'pill-ok' : 'pill-muted'}">${activa ? 'Activa' : 'Inactiva'}</span></td>
        <td class="text-nowrap">
          <button type="button" class="link-action" data-bs-toggle="modal" data-bs-target="#modalAsignatura" data-id="${esc(a._id)}">Editar</button> ·
          <button type="button" class="link-action ${activa ? 'danger' : ''}" data-toggle-asig="${esc(a._id)}">${activa ? 'Desactivar' : 'Activar'}</button>
        </td>
      </tr>`;
    }).join('') ||
      '<tr><td colspan="6"><div class="empty-state"><i class="bi bi-search"></i><strong>Sin resultados</strong>Prueba con otro codigo o nombre</div></td></tr>';
  };

  const pillSeccion = (s) => {
    if (s.estado === 'inactivo') return '<span class="pill pill-muted">Inactiva</span>';
    return estaLlena(s) ? '<span class="pill pill-warn">Completa</span>' : '<span class="pill pill-ok">Activa</span>';
  };
  const nombreAsig = (s) => (s.asignaturaId ? s.asignaturaId.nombre : '');
  const codigoAsig = (s) => (s.asignaturaId ? s.asignaturaId.codigo : '');

  const renderSecciones = () => {
    $('#tablaResumenSecciones').innerHTML = secciones.slice(0, 4).map((s) => `
      <tr><td><span class="code">${esc(codigoAsig(s))}</span>${esc(nombreAsig(s))}</td><td>${esc(s.codigoSeccion)}</td>
      <td>${s.matriculados} / ${s.cupoMaximo}</td><td>${pillSeccion(s)}</td></tr>`).join('') ||
      '<tr><td colspan="4"><div class="small text-muted-ui py-3">Todavía no hay secciones creadas.</div></td></tr>';

    $('#tablaSecciones').innerHTML = secciones.map((s) => `
      <tr><td><span class="code">${esc(codigoAsig(s))}</span>${esc(nombreAsig(s))}</td><td>${esc(s.codigoSeccion)}</td><td>${esc(s.periodoId ? s.periodoId.nombre : '')}</td>
      <td>${esc(s.docente)}</td><td>${esc(Api.formatearHorario(s.horario))}</td><td>${esc(s.aula)}</td><td>${s.matriculados} / ${s.cupoMaximo}</td><td>${pillSeccion(s)}</td></tr>`).join('') ||
      '<tr><td colspan="8"><div class="small text-muted-ui py-3">Todavía no hay secciones creadas.</div></td></tr>';
  };

  const renderEstudiantes = () => {
    const pills = { activa: ['pill-ok', 'Confirmada'], cancelada: ['pill-bad', 'Cancelada'] };
    $('#tablaEstudiantes').innerHTML = estudiantes.map((e) => {
      const m = e.matricula;
      const pill = m ? pills[m.estado] : ['pill-muted', 'Sin matrícula'];
      return `<tr><td>${esc(e.nombres)} ${esc(e.apellidos)}</td><td>${esc(e.numeroCuenta)}</td><td>${esc(e.carrera)}</td><td>${e.indice}</td>
        <td>${m ? m.totalCreditos : 0}</td><td><span class="pill ${pill[0]}">${pill[1]}</span></td>
        <td class="text-nowrap"><button type="button" class="link-action" data-indice="${esc(e._id)}">Editar índice</button></td></tr>`;
    }).join('');
    filtrarEstudiantes();
  };

  const renderVentanas = () => {
    $('#tablaVentanas').innerHTML = ventanas.map((v) => {
      const activa = v.estado === 'activa';
      const momento = Api.MOMENTOS[v.momento];
      return `
      <tr class="${activa ? '' : 'row-inactive'}">
        <td>${esc(v.periodoId ? v.periodoId.nombre : '')}</td>
        <td>${esc(Api.fmtDiaTexto(v.fecha))}</td>
        <td>${esc(Api.TANDAS[v.tanda])}</td>
        <td>${esc(Api.fmtHora(v.inicio))} – ${esc(Api.fmtHora(v.fin))}</td>
        <td><strong>${v.indiceMinimo} – ${v.indiceMaximo}</strong></td>
        <td><span class="pill ${activa ? momento[0] : 'pill-muted'}">${activa ? momento[1] : 'Inactiva'}</span></td>
        <td class="text-nowrap">
          <button type="button" class="link-action" data-bs-toggle="modal" data-bs-target="#modalVentana" data-id="${esc(v._id)}">Editar</button> ·
          <button type="button" class="link-action ${activa ? 'danger' : ''}" data-toggle-ven="${esc(v._id)}">${activa ? 'Desactivar' : 'Activar'}</button> ·
          <button type="button" class="link-action danger" data-borrar-ven="${esc(v._id)}">Eliminar</button>
        </td>
      </tr>`;
    }).join('') ||
      '<tr><td colspan="7"><div class="small text-muted-ui py-3">Todavía no hay ventanas de matrícula creadas.</div></td></tr>';
  };

  const renderReporte = () => {
    $('#tablaReporte').innerHTML = reporte.secciones.map((s) => {
      const pct = Math.min(100, s.porcentajeOcupacion);
      return `<tr><td><strong>${esc(s.asignatura ? s.asignatura.split(' - ')[0] : '')} ${esc(s.codigoSeccion)}</strong></td><td>${esc(s.docente)}</td><td>${s.matriculados} / ${s.cupoMaximo}</td>
        <td><div class="occupancy" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span class="${s.llena ? 'full' : ''}" style="width:${pct}%"></span></div></td>
        <td>${s.llena ? 'Llena' : 'Disponible'}</td></tr>`;
    }).join('') ||
      '<tr><td colspan="5"><div class="small text-muted-ui py-3">No hay secciones en el período abierto.</div></td></tr>';

    $('#repLlenas').textContent = reporte.resumen.seccionesLlenas;
    $('#repMatriculados').textContent = estudiantes.filter((e) => e.matricula && e.matricula.estado === 'activa').length;

    const mayor = reporte.secciones.find((s) => s.matriculados > 0);
    $('#repDemanda').textContent = mayor && mayor.asignatura ? mayor.asignatura.split(' - ').slice(1).join(' - ') : '—';
  };

  const renderActividad = () => {
    const panel = $$('.panel-title').find((h) => h.textContent.trim() === 'Actividad reciente');
    if (!panel) return;
    const contenedor = panel.parentElement;
    $$('.activity-item', contenedor).forEach((el) => el.remove());

    const items = [];
    const activo = periodoAbierto();
    if (activo) {
      items.push(['bi-calendar-check-fill', `Matrícula abierta · ${activo.nombre}`, `Hasta el ${Api.fmtFecha(activo.finMatricula)}`]);
    }
    const activas = estudiantes.filter((e) => e.matricula && e.matricula.estado === 'activa').length;
    items.push(['bi-check-circle-fill', `${activas} ${activas === 1 ? 'matrícula activa' : 'matrículas activas'}`, `${estudiantes.length} estudiantes registrados`]);
    reporte.secciones.filter((s) => s.llena).slice(0, 3).forEach((s) => {
      items.push(['bi-exclamation-circle-fill text-warning', `Sección ${s.asignatura ? s.asignatura.split(' - ')[0] : ''} ${s.codigoSeccion} llegó a su cupo máximo`, `${s.matriculados} / ${s.cupoMaximo} matriculados`]);
    });

    items.forEach(([icono, titulo, detalle]) => {
      const div = document.createElement('div');
      div.className = 'activity-item';
      div.innerHTML = `<i class="bi ${icono}"></i><div><div class="fw-semibold small">${esc(titulo)}</div><div class="small text-muted-ui">${esc(detalle)}</div></div>`;
      contenedor.appendChild(div);
    });
  };

  const renderTodo = () => {
    renderKpis();
    renderPeriodos();
    renderAsignaturas();
    renderSecciones();
    renderVentanas();
    renderEstudiantes();
    renderReporte();
    renderActividad();
  };

  const cargarTodo = async () => {
    try {
      const [rUsuario, rPeriodos, rAsignaturas, rSecciones, rCarreras, rEstudiantes, rReporte, rVentanas] = await Promise.all([
        Api.llamar('/auth/me'),
        Api.llamar('/admin/periodos'),
        Api.llamar('/admin/asignaturas'),
        Api.llamar('/admin/secciones'),
        Api.llamar('/carreras', { publica: true }),
        Api.llamar('/admin/estudiantes'),
        Api.llamar('/admin/reportes/secciones'),
        Api.llamar('/admin/ventanas')
      ]);
      periodos = rPeriodos.periodos;
      asignaturas = rAsignaturas.asignaturas;
      secciones = rSecciones.secciones;
      carreras = rCarreras.carreras;
      estudiantes = rEstudiantes.estudiantes;
      reporte = rReporte.reporte;
      ventanas = rVentanas.ventanas;

      Api.pintarTopbar(rUsuario.usuario, null);
      renderTodo();
    } catch (error) {
      mostrarToast(error.message, 'danger');
    }
  };

  const cambiarEstadoPeriodo = (id, estado) =>
    Api.llamar(`/admin/periodos/${id}/estado`, { metodo: 'PATCH', cuerpo: { estado } });

  $('#tablaPeriodos').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-periodo]');
    if (!btn) return;
    const periodo = periodos.find((p) => p._id === btn.dataset.periodo);

    if (periodo.estado === 'abierto') {
      confirmar(`Cerrar la matricula ${periodo.nombre}`,
        'Los estudiantes ya no podran matricular asignaturas ni realizar cambios en este periodo',
        'Cerrar matricula',
        () => ejecutar(() => cambiarEstadoPeriodo(periodo._id, 'cerrado'), `Matricula ${periodo.nombre} cerrada`));
    } else {
      confirmar(`Abrir la matricula ${periodo.nombre}`,
        'Si hay otro periodo abierto se cerrara automaticamente',
        'Abrir matricula',
        () => ejecutar(async () => {
          const otro = periodoAbierto();
          if (otro) await cambiarEstadoPeriodo(otro._id, 'cerrado');
          await cambiarEstadoPeriodo(periodo._id, 'abierto');
        }, `Matricula ${periodo.nombre} abierta`));
    }
  });

  $('#formConfig').addEventListener('submit', (e) => {
    e.preventDefault();
    const campo = $('#maxCreditos');
    const valor = Number(campo.value);
    const ok = Number.isInteger(valor) && valor >= 1 && valor <= 30;
    campo.classList.toggle('is-invalid', !ok);
    if (!ok) return;

    const activo = periodoAbierto();
    if (!activo) {
      mostrarToast('No hay un periodo abierto para configurar', 'danger');
      return;
    }
    ejecutar(
      () => Api.llamar(`/admin/periodos/${activo._id}`, { metodo: 'PUT', cuerpo: { maxCreditos: valor } }),
      `Maximo de creditos actualizado a ${valor}`
    );
  });

  const modalAsigEl = $('#modalAsignatura');
  const formAsig = $('#formAsignatura');
  let asignaturaEditando = null;

  $('#buscarAsig').addEventListener('input', renderAsignaturas);

  modalAsigEl.addEventListener('show.bs.modal', (e) => {
    const id = e.relatedTarget?.dataset.id;
    formAsig.reset();
    limpiarValidacion(formAsig);
    asignaturaEditando = id ? asignaturas.find((a) => a._id === id) : null;
    $('#asigTitulo').textContent = asignaturaEditando ? 'Editar asignatura' : 'Nueva asignatura';
    $('#asCodigo').readOnly = Boolean(asignaturaEditando);

    $('#asCarrera').innerHTML = carreras.map((c) => `<option value="${esc(c._id)}">${esc(c.nombre)}</option>`).join('');

    if (asignaturaEditando) {
      $('#asCodigo').value = asignaturaEditando.codigo;
      $('#asNombre').value = asignaturaEditando.nombre;
      $('#asCreditos').value = asignaturaEditando.creditos;
      if (asignaturaEditando.carreraId) $('#asCarrera').value = asignaturaEditando.carreraId._id;
      $('#asPrereq').value = asignaturaEditando.prerrequisitosIds.map((p) => p.codigo).join(', ');
      $('#asDescripcion').value = asignaturaEditando.descripcion || '';
    }
  });

  formAsig.addEventListener('submit', async (e) => {
    e.preventDefault();
    limpiarValidacion(formAsig);

    const codigo = $('#asCodigo').value.trim().toUpperCase();
    const creditos = Number($('#asCreditos').value);
    let valido = true;

    if (!/^[A-Z]{2,4}-?\d{2,4}$/.test(codigo)) valido = invalidar($('#asCodigo'), 'Usa letras y numeros (ej MAT-201)');
    else if (!asignaturaEditando && asignaturas.some((a) => a.codigo === codigo)) valido = invalidar($('#asCodigo'), 'Ya existe una asignatura con ese codigo');
    if (!campoVacio($('#asNombre'), 'Ingresa el nombre de la asignatura')) valido = false;
    if (!Number.isInteger(creditos) || creditos < 1 || creditos > 8) valido = invalidar($('#asCreditos'), 'Entre 1 y 8 creditos');

    const prerrequisitosIds = [];
    const textoPrereq = $('#asPrereq').value.trim();
    if (textoPrereq) {
      const codigos = textoPrereq.split(/[,\s]+/).filter(Boolean).map((c) => c.toUpperCase());
      const noExisten = [];
      codigos.forEach((c) => {
        const encontrada = asignaturas.find((a) => a.codigo === c);
        if (encontrada) prerrequisitosIds.push(encontrada._id);
        else noExisten.push(c);
      });
      if (noExisten.length) valido = invalidar($('#asPrereq'), `No existe: ${noExisten.join(', ')}`);
    }
    if (!valido) return;

    const datos = {
      codigo,
      nombre: $('#asNombre').value.trim(),
      creditos,
      carreraId: $('#asCarrera').value,
      prerrequisitosIds,
      descripcion: $('#asDescripcion').value.trim()
    };

    const ok = await ejecutar(
      () => (asignaturaEditando
        ? Api.llamar(`/admin/asignaturas/${asignaturaEditando._id}`, { metodo: 'PUT', cuerpo: datos })
        : Api.llamar('/admin/asignaturas', { metodo: 'POST', cuerpo: datos })),
      asignaturaEditando ? 'Asignatura actualizada correctamente' : 'Asignatura creada correctamente'
    );
    if (ok) bootstrap.Modal.getInstance(modalAsigEl).hide();
  });

  $('#tablaAsignaturas').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-toggle-asig]');
    if (!btn) return;
    const asignatura = asignaturas.find((a) => a._id === btn.dataset.toggleAsig);
    const cambiar = (estado, mensaje) => ejecutar(
      () => Api.llamar(`/admin/asignaturas/${asignatura._id}/estado`, { metodo: 'PATCH', cuerpo: { estado } }),
      mensaje
    );

    if (asignatura.estado === 'activo') {
      confirmar(`Desactivar ${asignatura.codigo} · ${asignatura.nombre}`,
        'La asignatura dejara de ofrecerse en nuevas secciones Sus matriculas y su historial se conservan',
        'Desactivar',
        () => cambiar('inactivo', `${asignatura.codigo} desactivada`));
    } else {
      cambiar('activo', `${asignatura.codigo} activada`);
    }
  });

  const modalSecEl = $('#modalSeccion');
  const formSec = $('#formSeccion');

  const DIAS_TEXTO = { lun: 'lunes', mar: 'martes', mie: 'miercoles', jue: 'jueves', vie: 'viernes', sab: 'sabado' };
  const leerHorario = (texto) => {
    const horas = normalizar(texto).match(/(\d{1,2}:\d{2})\s*[-–—]\s*(\d{1,2}:\d{2})/);
    if (!horas) return null;
    const dias = [];
    (normalizar(texto).slice(0, horas.index).match(/lun|mar|mie|jue|vie|sab/g) || []).forEach((d) => {
      if (!dias.includes(DIAS_TEXTO[d])) dias.push(DIAS_TEXTO[d]);
    });
    if (!dias.length) return null;
    const dosDigitos = (h) => h.padStart(5, '0');
    return dias.map((dia) => ({ dia, horaInicio: dosDigitos(horas[1]), horaFin: dosDigitos(horas[2]) }));
  };

  modalSecEl.addEventListener('show.bs.modal', () => {
    formSec.reset();
    limpiarValidacion(formSec);
    $('#seAsignatura').innerHTML = asignaturas.filter((a) => a.estado === 'activo')
      .map((a) => `<option value="${esc(a._id)}">${esc(a.codigo)} · ${esc(a.nombre)}</option>`).join('');
    $('#sePeriodo').innerHTML = periodos.filter((p) => p.estado !== 'cerrado')
      .map((p) => `<option value="${esc(p._id)}" ${p.estado === 'abierto' ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('');
  });

  formSec.addEventListener('submit', async (e) => {
    e.preventDefault();
    limpiarValidacion(formSec);

    const asig = $('#seAsignatura').value;
    const periodo = $('#sePeriodo').value;
    const codigo = $('#seCodigo').value.trim().toUpperCase();
    const cupo = Number($('#seCupo').value);
    const horario = leerHorario($('#seHorario').value);
    let valido = true;

    if (!asig || !periodo) {
      mostrarToast('Necesitas al menos una asignatura activa y un periodo que no este cerrado', 'danger');
      return;
    }
    if (!/^[A-Z0-9]{1,3}$/.test(codigo)) valido = invalidar($('#seCodigo'), 'Usa hasta 3 letras o numeros (ej A02)');
    else if (secciones.some((s) => s.asignaturaId && s.asignaturaId._id === asig && s.periodoId && s.periodoId._id === periodo && s.codigoSeccion === codigo)) valido = invalidar($('#seCodigo'), 'Esa seccion ya existe para el periodo');
    if (!campoVacio($('#seDocente'), 'Ingresa el nombre del docente')) valido = false;
    if (!$('#seHorario').value.trim()) valido = invalidar($('#seHorario'), 'Ingresa el horario de la seccion');
    else if (!horario) valido = invalidar($('#seHorario'), 'Usa el formato: Mar y jue 10:00-12:00');
    else if (horario[0].horaFin <= horario[0].horaInicio) valido = invalidar($('#seHorario'), 'La hora de fin debe ser posterior a la de inicio');
    if (!campoVacio($('#seAula'), 'Ingresa el aula')) valido = false;
    if (!Number.isInteger(cupo) || cupo < 1 || cupo > 200) valido = invalidar($('#seCupo'), 'Entre 1 y 200 cupos');
    if (!valido) return;

    const ok = await ejecutar(
      () => Api.llamar('/admin/secciones', {
        metodo: 'POST',
        cuerpo: {
          asignaturaId: asig,
          periodoId: periodo,
          codigoSeccion: codigo,
          docente: $('#seDocente').value.trim(),
          horario,
          aula: $('#seAula').value.trim(),
          cupoMaximo: cupo
        }
      }),
      `Seccion ${codigo} creada correctamente`
    );
    if (ok) bootstrap.Modal.getInstance(modalSecEl).hide();
  });

  const modalVenEl = $('#modalVentana');
  const formVen = $('#formVentana');
  let ventanaEditando = null;

  modalVenEl.addEventListener('show.bs.modal', (e) => {
    const id = e.relatedTarget?.dataset.id;
    formVen.reset();
    limpiarValidacion(formVen);
    ventanaEditando = id ? ventanas.find((v) => v._id === id) : null;
    $('#venTitulo').textContent = ventanaEditando ? 'Editar ventana' : 'Nueva ventana';

    const abiertos = periodos.filter((p) => p.estado !== 'cerrado');
    $('#vePeriodo').innerHTML = (ventanaEditando
      ? periodos.filter((p) => ventanaEditando.periodoId && p._id === ventanaEditando.periodoId._id)
      : abiertos
    ).map((p) => `<option value="${esc(p._id)}" ${p.estado === 'abierto' ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('');
    $('#vePeriodo').disabled = Boolean(ventanaEditando);

    const horarioEspecial = Boolean(ventanaEditando) && ventanaEditando.tanda === 'personalizada';
    $('#veFecha').disabled = horarioEspecial;
    $('#veTanda').disabled = horarioEspecial;
    $('#veNota').textContent = horarioEspecial
      ? 'Esta ventana tiene un horario especial: el día y la tanda no se modifican desde aquí.'
      : 'Ambas tandas cierran a las 11:59 p. m. del mismo día.';

    if (ventanaEditando) {
      $('#veFecha').value = ventanaEditando.fecha;
      if (!horarioEspecial) $('#veTanda').value = ventanaEditando.tanda;
      $('#veMin').value = ventanaEditando.indiceMinimo;
      $('#veMax').value = ventanaEditando.indiceMaximo;
    }
  });

  formVen.addEventListener('submit', async (e) => {
    e.preventDefault();
    limpiarValidacion(formVen);

    const periodo = $('#vePeriodo').value;
    const fecha = $('#veFecha').value;
    const textoMin = $('#veMin').value.trim();
    const textoMax = $('#veMax').value.trim();
    const minimo = Number(textoMin);
    const maximo = Number(textoMax);
    let valido = true;

    if (!periodo) {
      mostrarToast('Necesitas un período que no esté cerrado', 'danger');
      return;
    }
    if (!$('#veFecha').disabled && !fecha) valido = invalidar($('#veFecha'), 'Elige el día de la ventana');
    if (!textoMin || Number.isNaN(minimo) || minimo < 0 || minimo > 100) valido = invalidar($('#veMin'), 'Entre 0 y 100');
    if (!textoMax || Number.isNaN(maximo) || maximo < 0 || maximo > 100) valido = invalidar($('#veMax'), 'Entre 0 y 100');
    if (valido && minimo > maximo) valido = invalidar($('#veMin'), 'El mínimo no puede ser mayor al máximo');
    if (!valido) return;

    const datos = { indiceMinimo: minimo, indiceMaximo: maximo };
    if (!$('#veFecha').disabled) {
      datos.fecha = fecha;
      datos.tanda = $('#veTanda').value;
    }

    const ok = await ejecutar(
      () => (ventanaEditando
        ? Api.llamar(`/admin/ventanas/${ventanaEditando._id}`, { metodo: 'PUT', cuerpo: datos })
        : Api.llamar('/admin/ventanas', { metodo: 'POST', cuerpo: { ...datos, periodoId: periodo } })),
      ventanaEditando ? 'Ventana actualizada correctamente' : 'Ventana creada correctamente'
    );
    if (ok) bootstrap.Modal.getInstance(modalVenEl).hide();
  });

  $('#tablaVentanas').addEventListener('click', (e) => {
    const toggle = e.target.closest('[data-toggle-ven]');
    const borrar = e.target.closest('[data-borrar-ven]');

    if (toggle) {
      const ventana = ventanas.find((v) => v._id === toggle.dataset.toggleVen);
      const estado = ventana.estado === 'activa' ? 'inactiva' : 'activa';
      ejecutar(
        () => Api.llamar(`/admin/ventanas/${ventana._id}/estado`, { metodo: 'PATCH', cuerpo: { estado } }),
        estado === 'activa' ? 'Ventana activada' : 'Ventana desactivada'
      );
    }

    if (borrar) {
      const ventana = ventanas.find((v) => v._id === borrar.dataset.borrarVen);
      confirmar(`Eliminar la ventana de índice ${ventana.indiceMinimo} a ${ventana.indiceMaximo}`,
        'Los estudiantes de ese rango se quedarán sin ventana de matrícula hasta que crees otra',
        'Eliminar',
        () => ejecutar(() => Api.llamar(`/admin/ventanas/${ventana._id}`, { metodo: 'DELETE' }), 'Ventana eliminada'));
    }
  });

  const modalIndEl = $('#modalIndice');
  const formInd = $('#formIndice');
  let estudianteEditando = null;

  $('#tablaEstudiantes').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-indice]');
    if (!btn) return;
    estudianteEditando = estudiantes.find((s) => s._id === btn.dataset.indice);
    formInd.reset();
    limpiarValidacion(formInd);
    $('#indNombre').textContent = `${estudianteEditando.nombres} ${estudianteEditando.apellidos} · Cuenta ${estudianteEditando.numeroCuenta}`;
    $('#inValor').value = estudianteEditando.indice;
    bootstrap.Modal.getOrCreateInstance(modalIndEl).show();
  });

  formInd.addEventListener('submit', async (e) => {
    e.preventDefault();
    limpiarValidacion(formInd);

    const texto = $('#inValor').value.trim();
    const valor = Number(texto);
    if (!texto || Number.isNaN(valor) || valor < 0 || valor > 100) {
      invalidar($('#inValor'));
      return;
    }

    const ok = await ejecutar(
      () => Api.llamar(`/admin/estudiantes/${estudianteEditando._id}/indice`, { metodo: 'PATCH', cuerpo: { indice: valor } }),
      `Índice de ${estudianteEditando.nombres} actualizado a ${valor}`
    );
    if (ok) bootstrap.Modal.getInstance(modalIndEl).hide();
  });

  function filtrarEstudiantes() {
    const texto = normalizar($('#buscarEst').value.trim());
    let visibles = 0;
    const filas = $$('#tablaEstudiantes tr');
    filas.forEach((tr) => {
      const coincide = normalizar(tr.textContent).includes(texto);
      tr.classList.toggle('d-none', !coincide);
      if (coincide) visibles++;
    });
    $('#estVacio').classList.toggle('d-none', visibles > 0);
  }
  $('#buscarEst').addEventListener('input', filtrarEstudiantes);

  cargarTodo();
})();
