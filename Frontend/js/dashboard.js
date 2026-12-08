(() => {
  'use strict';

  if (!Api.exigirSesion('estudiante')) return;

  let MAX_CREDITOS = 18;
  let datos = { usuario: null, periodo: null, matricula: null, movimientos: [], ventana: null };

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const plural = (n, singular, pluralTxt) => `${n} ${n === 1 ? singular : pluralTxt}`;
  const esc = Api.esc;

  const bind = (clave, valor) => $$(`[data-bind="${clave}"]`).forEach((el) => { el.textContent = valor; });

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
      history.replaceState(null, '', enlace.getAttribute('href'));
      cerrarSidebar();
      window.scrollTo({ top: 0 });
    });
  });

  $$('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      irAVista(btn.dataset.goto);
    });
  });

  window.addEventListener('hashchange', () => irAVista(location.hash.slice(1)));
  if (location.hash) irAVista(location.hash.slice(1));

  const DIAS_CORTOS = { lunes: 'LUN', martes: 'MAR', miercoles: 'MIÉ', jueves: 'JUE', viernes: 'VIE', sabado: 'SÁB' };

  const sinDatos = (texto) => `<div class="small text-muted-ui py-2">${esc(texto)}</div>`;

  const pintarTotales = () => {
    const m = datos.matricula;
    const n = m ? m.secciones.length : 0;
    const total = m ? m.totalCreditos : 0;
    const valores = {
      'creditos': total,
      'creditos-de': `${total} de ${MAX_CREDITOS}`,
      'creditos-label': plural(total, 'credito', 'creditos'),
      'total-label': `Total matriculado: ${plural(total, 'credito', 'creditos')}`,
      'num-asig': plural(n, 'asignatura', 'asignaturas'),
      'asig-count': plural(n, 'matriculada', 'matriculadas'),
      'num-curso': n,
      'resumen-comprobante': `${plural(n, 'asignatura', 'asignaturas')} · ${plural(n, 'seccion', 'secciones')} · Sin cruces de horario`,
      'max-creditos': MAX_CREDITOS,
      'nota-max': `De un máximo de ${MAX_CREDITOS} créditos`
    };
    Object.entries(valores).forEach(([clave, valor]) => bind(clave, valor));
  };

  const pintarPeriodo = () => {
    const { periodo, matricula } = datos;
    const p = periodo || (matricula && matricula.periodo) || null;
    const limite = (matricula && matricula.periodo && matricula.periodo.fechaLimiteRetiro) || (periodo && periodo.fechaLimiteRetiro);

    bind('sub-inicio', p ? `Este es el resumen de tu matrícula del ${p.nombre}.` : 'Todavía no hay un período de matrícula abierto.');
    bind('sub-matricula', p ? `Consulta tu carga académica y gestiona tus cambios para el ${p.nombre}.` : 'Todavía no hay un período de matrícula abierto.');
    bind('fecha-limite', limite ? Api.fmtFecha(limite) : '—');
    bind('hora-limite', limite ? `Hasta las ${Api.fmtHora(limite)}` : '');
    bind('nota-periodo', periodo
      ? `La matrícula está abierta del ${Api.fmtFecha(periodo.inicioMatricula)} al ${Api.fmtFecha(periodo.finMatricula)}.`
      : 'No hay un período de matrícula abierto en este momento.');
  };

  const pintarVentana = () => {
    const r = datos.ventana;
    const d = Api.describirVentana(r);
    const pill = $('#ventanaPill');
    pill.className = `pill ${d.pill[0]}`;
    pill.textContent = d.pill[1];
    $('#ventanaIndice').textContent = r.indice;
    $('#ventanaTitulo').textContent = d.titulo;
    $('#ventanaDetalle').textContent = d.detalle;

    $('#tablaVentanas').innerHTML = r.calendario.length
      ? r.calendario.map((v) => {
        const momento = Api.MOMENTOS[v.momento];
        return `<tr class="${v.esMia ? '' : 'row-inactive'}">
          <td>${esc(Api.fmtDiaTexto(v.fecha))}</td>
          <td>${esc(Api.TANDAS[v.tanda])} · ${esc(Api.fmtHora(v.inicio))} – ${esc(Api.fmtHora(v.fin))}</td>
          <td>${v.indiceMinimo} – ${v.indiceMaximo}</td>
          <td><span class="pill ${momento[0]}">${momento[1]}</span>${v.esMia ? ' <span class="pill pill-info">Tu ventana</span>' : ''}</td>
        </tr>`;
      }).join('')
      : '<tr><td colspan="4"><div class="small text-muted-ui py-3">Todavía no hay ventanas de matrícula publicadas.</div></td></tr>';
  };

  const pintarEstado = () => {
    const m = datos.matricula;
    const pill = $('#estadoPillInicio');
    if (!m) {
      pill.className = 'pill pill-muted';
      pill.textContent = 'Sin matrícula';
      bind('registro', 'Aún no confirmas tu matrícula');
      bind('aviso-titulo', 'Todavía no tienes una matrícula confirmada.');
      bind('linea-registro', 'Aún no tienes una matrícula registrada en este período');
      bind('notice-matricula', 'Sin matrícula confirmada');
      bind('nota-matricula', 'Cuando confirmes tus asignaturas aparecerán aquí.');
      return;
    }
    const activa = m.estado === 'activa';
    pill.className = `pill ${activa ? 'pill-ok' : 'pill-bad'}`;
    pill.textContent = activa ? 'Confirmada' : 'Cancelada';
    bind('registro', `Registro ${m.codigo}`);
    bind('aviso-titulo', activa
      ? 'Tu matrícula está confirmada. Los cambios requieren una nueva confirmación.'
      : 'Retiraste todas tus asignaturas. Puedes volver a matricular desde la oferta académica.');
    bind('linea-registro', `Registro ${m.codigo} · Confirmado el ${Api.fmtFechaHora(m.fechaConfirmacion)}`);
    bind('notice-matricula', `${activa ? 'Matrícula confirmada' : 'Matrícula cancelada'} · ${plural(m.totalCreditos, 'crédito', 'créditos')}`);
    bind('nota-matricula', `${plural(m.secciones.length, 'asignatura vigente', 'asignaturas vigentes')} · Actualizado el ${Api.fmtFechaHora(m.actualizadoEn)}.`);
  };

  const pintarClases = () => {
    const m = datos.matricula;
    const bloques = [];
    (m ? m.secciones : []).forEach((s) => {
      (s.horario || []).forEach((h) => bloques.push({ ...h, asignatura: s.asignatura }));
    });
    bloques.sort((a, b) => Api.ORDEN_DIAS.indexOf(a.dia) - Api.ORDEN_DIAS.indexOf(b.dia) || a.horaInicio.localeCompare(b.horaInicio));
    $('#proximasClases').innerHTML = bloques.length
      ? bloques.map((b) => `
        <div class="schedule-row"><span class="schedule-day">${DIAS_CORTOS[b.dia]}</span><span class="fw-semibold">${esc(b.asignatura)}</span><span class="schedule-time">${esc(b.horaInicio)} – ${esc(b.horaFin)}</span></div>`).join('')
      : sinDatos('Cuando matricules asignaturas, tus clases aparecerán aquí.');
  };

  const pintarTablaMatricula = () => {
    const m = datos.matricula;
    const limite = m && m.periodo ? new Date(m.periodo.fechaLimiteRetiro) : null;
    const puedeRetirar = m && m.periodo && m.periodo.estado !== 'cerrado' && limite && new Date() <= limite;

    $('#tablaMatricula').innerHTML = m && m.secciones.length
      ? m.secciones.map((s) => `
        <tr data-enrolled="${esc(s.seccionId)}" data-name="${esc(s.asignatura)}" data-section="${esc(s.codigoSeccion)}" data-credits="${s.creditos}">
          <td><span class="code">${esc(s.codigoAsignatura)}</span><strong>${esc(s.asignatura)}</strong><span class="sub">${esc(s.docente)}</span></td>
          <td>${esc(s.codigoSeccion)}</td><td>${esc(Api.formatearHorario(s.horario))}<span class="sub">${esc(s.aula)}</span></td><td>${s.creditos}</td>
          <td>${puedeRetirar
            ? '<button class="link-action danger" type="button" data-bs-toggle="modal" data-bs-target="#modalRetiro">Retirar asignatura</button>'
            : '<span class="small text-muted-ui">Plazo de retiro vencido</span>'}</td>
        </tr>`).join('')
      : '<tr><td colspan="5"><div class="small text-muted-ui py-3">Aún no tienes asignaturas matriculadas. ' +
        '<a href="oferta.html">Ver la oferta académica</a></div></td></tr>';
  };

  const pintarActividad = () => {
    const recientes = datos.movimientos.slice(0, 3);
    $$('[data-activity]').forEach((lista) => {
      lista.innerHTML = recientes.length
        ? recientes.map((mov) => `
          <div class="activity-item"><i class="bi ${mov.accion === 'matricula' ? 'bi-check-circle-fill' : 'bi-arrow-repeat'}"></i>
            <div><div class="fw-semibold">${mov.accion === 'matricula' ? 'Matrícula confirmada' : 'Retiro confirmado'}</div>
              <div class="small text-muted-ui">${esc(mov.asignatura || '')} · ${esc(Api.fmtFechaHora(mov.fecha))}</div></div></div>`).join('')
        : sinDatos('Todavía no tienes movimientos.');
    });
  };

  const pintarComprobante = async () => {
    const m = datos.matricula;
    const cuerpo = $('#tablaComprobante');

    if (!m) {
      cuerpo.innerHTML = '<tr><td colspan="4"><div class="small text-muted-ui py-3">Todavía no hay un comprobante porque no has confirmado tu matrícula.</div></td></tr>';
      bind('num-comprobante', 'N.º —');
      bind('codigo-matricula', 'pendiente');
      $('#fechaEmision').textContent = '';
      $('#notaRetiro').classList.add('d-none');
      $('#estadoComprobante').className = 'pill pill-muted';
      $('#estadoComprobante').textContent = 'Sin matrícula';
      $('#estadoRegistro').textContent = 'Sin matrícula';
      $('#estadoRegistro').classList.remove('text-success');
      return;
    }

    let c = null;
    try {
      c = (await Api.llamar(`/matriculas/${m._id}/comprobante`)).comprobante;
    } catch (error) {
      mostrarToast(error.message, 'danger');
      return;
    }

    const activa = c.estado === 'activa';
    bind('num-comprobante', `N.º ${c.codigoMatricula}`);
    bind('codigo-matricula', c.codigoMatricula);
    bind('periodo-comprobante', `Período académico ${c.periodo}`);
    $('#fechaEmision').textContent = `Emitido el ${Api.fmtFechaHora(c.generadoEn)}`;
    $('#estadoComprobante').className = `pill ${activa ? (c.retiradas.length ? 'pill-info' : 'pill-ok') : 'pill-bad'}`;
    $('#estadoComprobante').textContent = activa ? (c.retiradas.length ? 'Actualizada' : 'Confirmada') : 'Cancelada';
    $('#estadoRegistro').textContent = activa ? (c.retiradas.length ? 'Actualizada' : 'Confirmada') : 'Cancelada';
    $('#estadoRegistro').classList.toggle('text-success', activa && !c.retiradas.length);

    const e = c.estudiante;
    bind('comp-estudiante', `${e.nombres} ${e.apellidos}`);
    bind('comp-cuenta', `Número de cuenta ${e.numeroCuenta}`);
    bind('comp-carrera', e.carreraId ? e.carreraId.nombre : '—');

    cuerpo.innerHTML = c.asignaturas.length
      ? c.asignaturas.map((s) => `
        <tr><td><span class="code">${esc(s.codigoAsignatura)}</span><strong>${esc(s.asignatura)}</strong><span class="sub">${esc(s.docente)}</span></td>
          <td>${esc(s.codigoSeccion)}</td><td>${esc(Api.formatearHorario(s.horario))}<span class="sub">${esc(s.aula)}</span></td><td class="text-end">${s.creditos}</td></tr>`).join('')
      : '<tr><td colspan="4"><div class="small text-muted-ui py-3">No tienes asignaturas vigentes en esta matrícula.</div></td></tr>';

    const nota = $('#notaRetiro');
    if (c.retiradas.length) {
      nota.textContent = c.retiradas
        .map((r) => `Se retiró ${r.codigoAsignatura} · ${r.asignatura} (sección ${r.codigoSeccion}) el ${Api.fmtFechaHora(r.fechaRetiro)}.`)
        .join(' ');
      nota.classList.remove('d-none');
    } else {
      nota.classList.add('d-none');
    }
  };

  const normalizar = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  const pintarHistorial = () => {
    const { usuario, matricula } = datos;
    const aprobadas = usuario.asignaturasAprobadasIds || [];
    const vigentes = matricula ? matricula.secciones : [];
    const retiradas = matricula ? matricula.retiradas : [];
    const anio = matricula ? String(new Date(matricula.fechaConfirmacion).getFullYear()) : '';
    const nombrePeriodo = matricula && matricula.periodo ? matricula.periodo.nombre : '—';

    bind('cred-aprobados', aprobadas.reduce((suma, a) => suma + a.creditos, 0));
    bind('asig-aprobadas', aprobadas.length);
    bind('promedio', '—');

    const filas = [];
    aprobadas.forEach((a) => {
      filas.push(`<tr data-year=""><td>${esc(a.codigo)}</td><td>${esc(a.nombre)}</td><td>${a.creditos}</td><td>—</td><td>—</td><td>—</td><td>—</td><td><span class="pill pill-ok">Aprobada</span></td></tr>`);
    });
    vigentes.forEach((s) => {
      filas.push(`<tr data-year="${anio}"><td>${esc(s.codigoAsignatura)}</td><td>${esc(s.asignatura)}</td><td>${s.creditos}</td><td>${esc(s.codigoSeccion)}</td><td>${anio}</td><td>${esc(nombrePeriodo)}</td><td>—</td><td><span class="pill pill-info">En curso</span></td></tr>`);
    });
    retiradas.forEach((s) => {
      filas.push(`<tr data-year="${anio}"><td>${esc(s.codigoAsignatura)}</td><td>${esc(s.asignatura)}</td><td>${s.creditos}</td><td>${esc(s.codigoSeccion)}</td><td>${anio}</td><td>${esc(nombrePeriodo)}</td><td>—</td><td><span class="pill pill-bad">Retirada</span></td></tr>`);
    });
    $('#tablaHistorial').innerHTML = filas.join('');

    const anios = anio ? [anio] : [];
    $('#histAnio').innerHTML = '<option value="">Todos los años</option>' + anios.map((a) => `<option>${a}</option>`).join('');
    filtrarHistorial();

    $('#tablaMovimientos').innerHTML = datos.movimientos.length
      ? datos.movimientos.map((mov) => {
        const esMatricula = mov.accion === 'matricula';
        const [codigo, ...resto] = (mov.asignatura || '').split(' - ');
        return `<tr><td>${esc(Api.fmtFechaHora(mov.fecha))}</td><td>${esMatricula ? 'Matrícula confirmada' : 'Retiro confirmado'}</td>
          <td>${esc(codigo)}${resto.length ? ` · ${esc(resto.join(' - '))}` : ''}</td><td>${esc(mov.codigoSeccion || '')}</td>
          <td><span class="pill ${esMatricula ? 'pill-ok' : 'pill-warn'}">${esMatricula ? 'Registrada' : 'Retirada'}</span></td></tr>`;
      }).join('')
      : '<tr><td colspan="5"><div class="small text-muted-ui py-3">Todavía no tienes movimientos de matrícula.</div></td></tr>';
  };

  const filtrarHistorial = () => {
    const texto = normalizar($('#histBuscar').value.trim());
    const anio = $('#histAnio').value;
    let visibles = 0;
    const filas = $$('#tablaHistorial tr');
    filas.forEach((tr) => {
      const coincide = normalizar(tr.textContent).includes(texto) && (!anio || tr.dataset.year === anio);
      tr.classList.toggle('d-none', !coincide);
      if (coincide) visibles++;
    });
    $('#histVacio').classList.toggle('d-none', visibles > 0 || filas.length === 0);
  };
  $('#histBuscar').addEventListener('input', filtrarHistorial);
  $('#histAnio').addEventListener('change', filtrarHistorial);

  const pintarPerfil = () => {
    const u = datos.usuario;
    $('#pfNombres').value = u.nombres;
    $('#pfApellidos').value = u.apellidos;
    $('#pfCorreo').value = u.correo;
    $('#pfCuenta').value = u.numeroCuenta;
    $('#pfCarrera').value = u.carreraId ? u.carreraId.nombre : '';
    $('#pfIndice').value = u.indice ?? 0;
  };

  $('#formPerfil').addEventListener('submit', async (e) => {
    e.preventDefault();
    let valido = true;
    ['#pfNombres', '#pfApellidos'].forEach((sel) => {
      const campo = $(sel);
      const ok = campo.value.trim().length >= 2;
      campo.classList.toggle('is-invalid', !ok);
      if (!ok) valido = false;
    });
    if (!valido) return;

    try {
      const r = await Api.llamar('/auth/me', {
        metodo: 'PUT',
        cuerpo: { nombres: $('#pfNombres').value.trim(), apellidos: $('#pfApellidos').value.trim() }
      });
      datos.usuario = r.usuario;
      Api.guardarSesion(Api.token(), r.usuario);
      Api.pintarTopbar(r.usuario, datos.periodo);
      $('#saludo').textContent = `Hola, ${r.usuario.nombres.split(' ')[0]}`;
      mostrarToast('Perfil actualizado correctamente.');
    } catch (error) {
      mostrarToast(error.message, 'danger');
    }
  });

  const modalRetiro = $('#modalRetiro');
  let filaActual = null;

  modalRetiro.addEventListener('show.bs.modal', (e) => {
    filaActual = e.relatedTarget.closest('tr');
    const { name, section, credits } = filaActual.dataset;
    const total = datos.matricula ? datos.matricula.totalCreditos : 0;
    $('#retiroNombre').textContent = name;
    $('#retiroDetalle').textContent =
      `Se actualizaran tus creditos (de ${total} a ${total - Number(credits)}), el cupo de la seccion ${section} y tu comprobante. ` +
      'Esta accion queda registrada en tu historial.';
  });

  $('#btnConfirmarRetiro').addEventListener('click', async () => {
    if (!filaActual) return;
    const { enrolled: seccionId, name } = filaActual.dataset;
    const boton = $('#btnConfirmarRetiro');
    boton.disabled = true;

    try {
      await Api.llamar(`/matriculas/${datos.matricula._id}/retiro`, {
        metodo: 'POST',
        cuerpo: { seccionId }
      });
      bootstrap.Modal.getInstance(modalRetiro).hide();
      await cargar();
      mostrarToast(`Retiraste ${name}. Tu comprobante fue actualizado.`);
    } catch (error) {
      bootstrap.Modal.getInstance(modalRetiro).hide();
      mostrarToast(error.message, 'danger');
    } finally {
      boton.disabled = false;
      filaActual = null;
    }
  });

  $('#btnImprimir').addEventListener('click', () => window.print());

  const cargar = async () => {
    try {
      const [rUsuario, rPeriodo, rMatricula, rMovimientos, rVentana] = await Promise.all([
        Api.llamar('/auth/me'),
        Api.llamar('/periodo-actual'),
        Api.llamar('/matriculas/me'),
        Api.llamar('/matriculas/me/historial'),
        Api.llamar('/matriculas/me/ventana')
      ]);

      datos = {
        usuario: rUsuario.usuario,
        periodo: rPeriodo.periodo,
        matricula: rMatricula.matricula,
        movimientos: rMovimientos.movimientos,
        ventana: rVentana
      };
      MAX_CREDITOS = datos.periodo ? datos.periodo.maxCreditos : 18;

      Api.pintarTopbar(datos.usuario, datos.periodo);
      $('#saludo').textContent = `Hola, ${datos.usuario.nombres.split(' ')[0]}`;
      pintarPeriodo();
      pintarVentana();
      pintarEstado();
      pintarTotales();
      pintarClases();
      pintarTablaMatricula();
      pintarActividad();
      pintarHistorial();
      pintarPerfil();
      await pintarComprobante();
    } catch (error) {
      mostrarToast(error.message, 'danger');
    }
  };

  cargar();
})();
