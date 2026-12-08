(() => {
  'use strict';

  if (!Api.exigirSesion('estudiante')) return;

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const normalizar = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const plural = (n, s, p) => `${n} ${n === 1 ? s : p}`;
  const esc = Api.esc;

  $('#btnSidebar').addEventListener('click', () => document.body.classList.toggle('sidebar-open'));
  $('#sidebarBackdrop').addEventListener('click', () => document.body.classList.remove('sidebar-open'));

  let MAX_CREDITOS = 18;
  let periodo = null;
  const porId = new Map();
  let matriculadas = [];
  let creditosBase = 0;
  const seleccion = new Set();
  let filtroEstado = 'todas';
  let hayError = false;
  let ventanaAbierta = false;

  const tarjetas = () => $$('#listaOferta .offer-card');
  const seleccionadas = () => [...seleccion].map((id) => porId.get(id));
  const creditosNuevos = () => seleccionadas().reduce((s, sec) => s + sec.asignaturaId.creditos, 0);

  const chocan = (a, b) =>
    a.some((x) => b.some((y) => x.dia === y.dia && x.horaInicio < y.horaFin && y.horaInicio < x.horaFin));

  const zonaAlertas = $('#ofertaAlertas');
  const limpiarAlertas = () => { zonaAlertas.innerHTML = ''; };

  const mostrarAlerta = (titulo, texto) => {
    limpiarAlertas();
    const aviso = document.createElement('div');
    aviso.className = 'notice notice-bad';
    aviso.setAttribute('role', 'alert');
    aviso.innerHTML = '<i class="bi bi-exclamation-circle"></i><div><strong></strong><span></span></div>' +
      '<button type="button" class="btn-close ms-auto" aria-label="Cerrar"></button>';
    aviso.querySelector('strong').textContent = titulo;
    aviso.querySelector('span').textContent = texto;
    aviso.querySelector('.btn-close').addEventListener('click', limpiarAlertas);
    zonaAlertas.appendChild(aviso);
  };

  const pintarVentana = (r) => {
    const d = Api.describirVentana(r);
    ventanaAbierta = d.abierta;

    const pill = $('#pillVentana');
    pill.className = `pill ${d.pill[0]}`;
    pill.textContent = d.pill[1];

    const zona = $('#ventanaAviso');
    zona.innerHTML = '';
    if (d.abierta) return;

    const aviso = document.createElement('div');
    aviso.className = `notice notice-${d.aviso}`;
    aviso.setAttribute('role', 'alert');
    aviso.innerHTML = '<i class="bi bi-clock-history"></i><div><strong></strong><span></span></div>';
    aviso.querySelector('strong').textContent = d.titulo;
    aviso.querySelector('span').textContent = d.detalle;
    zona.appendChild(aviso);
  };

  const estadoDe = (sec, matriculadasIds, codigosMatriculados, aprobadas) => {
    const asig = sec.asignaturaId;
    if (matriculadasIds.has(String(sec._id))) return 'matriculada';
    if (codigosMatriculados.has(asig.codigo)) return 'otra-seccion';
    if (aprobadas.has(String(asig._id))) return 'aprobada';
    if (asig.prerrequisitosIds.some((p) => !aprobadas.has(String(p._id)))) return 'bloqueada';
    if (sec.cuposDisponibles <= 0) return 'sin-cupo';
    return 'disponible';
  };

  const tarjetaHTML = (sec, estado, aprobadas) => {
    const asig = sec.asignaturaId;
    const horario = Api.formatearHorario(sec.horario);
    const bloqueada = ['bloqueada', 'sin-cupo', 'aprobada', 'otra-seccion'].includes(estado);

    let requisito = 'Sin prerrequisito';
    if (asig.prerrequisitosIds.length) {
      const cumplidos = asig.prerrequisitosIds.every((p) => aprobadas.has(String(p._id)));
      requisito = `Prerrequisito: ${esc(asig.prerrequisitosIds.map((p) => p.nombre).join(', '))} · ` +
        (cumplidos ? '<span class="text-success">Cumplido</span>' : '<span class="text-danger">Pendiente</span>');
    }

    const estados = {
      matriculada: ['<span class="pill pill-info">Matriculada</span>', 'Matriculada'],
      'otra-seccion': ['<span class="pill pill-warn">No habilitada</span>', 'Ya la matriculaste'],
      aprobada: ['<span class="pill pill-info">Aprobada</span>', 'Ya aprobada'],
      bloqueada: ['<span class="pill pill-warn">No habilitada</span>', 'Requisito pendiente'],
      'sin-cupo': ['<span class="pill pill-bad">Cupos: 0</span>', 'Sin cupo']
    };
    let pill;
    let accion;
    if (estado === 'disponible') {
      pill = `<span class="pill ${sec.cuposDisponibles <= 5 ? 'pill-warn' : 'pill-ok'}">Cupos: ${sec.cuposDisponibles}</span>`;
      accion = '<button class="btn btn-primary btn-select" type="button">Seleccionar</button>';
    } else {
      pill = estados[estado][0];
      accion = `<button class="btn btn-outline-ui" type="button" disabled>${estados[estado][1]}</button>`;
    }

    return `
      <article class="offer-card ${bloqueada ? 'is-locked' : ''}" data-id="${esc(sec._id)}" data-state="${estado}">
        <div><span class="oc-code">${esc(asig.codigo)}</span><span class="oc-credits">${plural(asig.creditos, 'crédito', 'créditos')}</span></div>
        <div><h3 class="oc-name">${esc(asig.nombre)}</h3>
          <div class="oc-meta"><span>Sección ${esc(sec.codigoSeccion)}</span><span>${esc(horario)}</span><span>${esc(sec.aula)}</span><span>${esc(sec.docente)}</span></div>
          <div class="oc-meta">${requisito}</div></div>
        <div>${pill}</div>
        <div class="oc-action">${accion}</div>
      </article>`;
  };

  const alternar = (tarjeta) => {
    const id = tarjeta.dataset.id;
    const sec = porId.get(id);
    const asig = sec.asignaturaId;

    if (seleccion.has(id)) {
      seleccion.delete(id);
      limpiarAlertas();
      return render();
    }

    const otras = [
      ...matriculadas.map((m) => ({ horario: m.horario, nombre: `${m.codigoAsignatura} · ${m.asignatura}` })),
      ...seleccionadas().map((o) => ({ horario: o.horario, nombre: `${o.asignaturaId.codigo} · ${o.asignaturaId.nombre}` }))
    ];
    const choque = otras.find((otra) => chocan(sec.horario, otra.horario));
    if (choque) {
      return mostrarAlerta('Cruce de horario',
        `${asig.nombre} (${Api.formatearHorario(sec.horario)}) se cruza con ${choque.nombre}.`);
    }

    const total = creditosBase + creditosNuevos() + asig.creditos;
    if (total > MAX_CREDITOS) {
      return mostrarAlerta('Superas el maximo de creditos',
        `Tu seleccion suma ${total} de ${MAX_CREDITOS} creditos permitidos. Quita una asignatura para continuar.`);
    }

    const repetida = seleccionadas().find((o) => o.asignaturaId._id === asig._id);
    if (repetida) {
      return mostrarAlerta('Asignatura repetida',
        `Ya elegiste ${asig.nombre} en la seccion ${repetida.codigoSeccion}. Quitala para elegir otra seccion.`);
    }

    seleccion.add(id);
    limpiarAlertas();
    render();
  };

  $('#listaOferta').addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-select');
    if (btn) alternar(btn.closest('.offer-card'));
  });

  const render = () => {
    const lista = tarjetas();

    lista.forEach((t) => {
      const activa = seleccion.has(t.dataset.id);
      t.classList.toggle('is-selected', activa);
      const btn = $('.btn-select', t);
      if (btn) {
        btn.className = `btn btn-select ${activa ? 'btn-outline-ui' : 'btn-primary'}`;
        btn.innerHTML = activa ? '<i class="bi bi-check2 me-1"></i> Seleccionada' : 'Seleccionar';
      }
    });

    const n = seleccion.size;
    const nuevos = creditosNuevos();
    const total = creditosBase + nuevos;
    $('#selResumen').textContent = `${plural(n, 'asignatura seleccionada', 'asignaturas seleccionadas')} · ${plural(nuevos, 'credito nuevo', 'creditos nuevos')}`;
    $('#selDetalle').textContent = n
      ? `Carga total: ${total} de ${MAX_CREDITOS} creditos. Tu seleccion aun no es una matricula: revisala y confirmala.`
      : `Carga total: ${total} de ${MAX_CREDITOS} creditos. Elige las asignaturas que quieres agregar.`;
    const barra = $('#barCreditos');
    barra.style.width = `${Math.min(100, (total / MAX_CREDITOS) * 100)}%`;
    barra.classList.toggle('full', total >= MAX_CREDITOS);

    $('#btnRevisar').disabled = n === 0 || !ventanaAbierta;

    $('#cntTodas').textContent = `(${lista.length})`;
    $('#cntDisp').textContent = `(${lista.filter((t) => t.dataset.state === 'disponible').length})`;
    $('#cntSel').textContent = `(${n})`;

    aplicarFiltros();
  };

  function aplicarFiltros() {
    const texto = normalizar($('#buscador').value.trim());
    const dia = $('#filtroDia').value;
    let visibles = 0;

    tarjetas().forEach((t) => {
      const sec = porId.get(t.dataset.id);
      const coincideTexto = !texto || normalizar(`${sec.asignaturaId.codigo} ${sec.asignaturaId.nombre}`).includes(texto);
      const coincideDia = !dia || sec.horario.some((h) => h.dia === dia);
      const coincideEstado =
        filtroEstado === 'todas' ||
        (filtroEstado === 'disponibles' && t.dataset.state === 'disponible') ||
        (filtroEstado === 'seleccion' && seleccion.has(t.dataset.id));

      const mostrar = coincideTexto && coincideDia && coincideEstado;
      t.classList.toggle('d-none', !mostrar);
      if (mostrar) visibles++;
    });

    $('#ofertaVacia').classList.toggle('d-none', visibles > 0);
  }

  $('#formBusqueda').addEventListener('submit', (e) => { e.preventDefault(); aplicarFiltros(); });
  $('#buscador').addEventListener('input', aplicarFiltros);
  $('#filtroDia').addEventListener('change', aplicarFiltros);

  $$('#filtrosEstado [data-filtro]').forEach((btn) => {
    btn.addEventListener('click', () => {
      filtroEstado = btn.dataset.filtro;
      $$('#filtrosEstado .nav-link').forEach((b) => b.classList.toggle('active', b === btn));
      aplicarFiltros();
    });
  });

  const modalResumen = $('#modalResumen');
  const chk = $('#chkRevisado');
  const btnConfirmar = $('#btnConfirmar');
  const textoBotonConfirmar = btnConfirmar.innerHTML;
  let validacionOk = false;

  const pintarValidacion = (tipo, titulo, texto) => {
    const caja = $('#resumenValidacion');
    const iconos = { ok: 'bi-shield-check', bad: 'bi-exclamation-circle', info: 'bi-hourglass-split' };
    caja.className = `notice notice-${tipo} mt-3`;
    $('i', caja).className = `bi ${iconos[tipo]}`;
    $('#validacionTitulo').textContent = titulo;
    $('#validacionTexto').textContent = texto;
  };

  const validarEnServidor = async () => {
    validacionOk = false;
    pintarValidacion('info', 'Validando tu selección…', '');
    try {
      const r = await Api.llamar('/matriculas/validar', {
        metodo: 'POST',
        cuerpo: { seccionesIds: [...seleccion] }
      });
      validacionOk = r.valido;
      if (r.valido) {
        pintarValidacion('ok', 'Tu selección cumple las reglas',
          `Máximo de ${r.maxCreditos} créditos, sin cruces de horario, prerrequisitos cumplidos y cupos disponibles.`);
      } else {
        pintarValidacion('bad', 'Tu selección no se puede confirmar', r.conflictos.join('. '));
      }
    } catch (error) {
      pintarValidacion('bad', 'No se pudo validar', error.message);
    }
    btnConfirmar.disabled = !(validacionOk && chk.checked);
  };

  modalResumen.addEventListener('show.bs.modal', () => {
    const lista = $('#resumenLista');
    lista.innerHTML = '';
    seleccionadas().forEach((sec) => {
      const fila = document.createElement('tr');
      fila.innerHTML = '<td><span class="code"></span><strong></strong></td><td></td><td></td><td class="text-end"></td>';
      const celdas = fila.querySelectorAll('td');
      $('.code', fila).textContent = sec.asignaturaId.codigo;
      $('strong', fila).textContent = sec.asignaturaId.nombre;
      celdas[1].textContent = sec.codigoSeccion;
      celdas[2].textContent = Api.formatearHorario(sec.horario);
      celdas[3].textContent = sec.asignaturaId.creditos;
      lista.appendChild(fila);
    });

    const nuevos = creditosNuevos();
    $('#resumenNota').textContent = `Se sumaran a tus ${creditosBase} creditos ya matriculados.`;
    $('#resumenTotal').textContent = `Total: ${creditosBase + nuevos} de ${MAX_CREDITOS} creditos`;

    chk.checked = false;
    btnConfirmar.disabled = true;
    btnConfirmar.innerHTML = textoBotonConfirmar;
    validarEnServidor();
  });

  modalResumen.addEventListener('hidden.bs.modal', () => {
    if (hayError) {
      hayError = false;
      seleccion.clear();
      cargar();
    }
  });

  chk.addEventListener('change', () => { btnConfirmar.disabled = !(validacionOk && chk.checked); });

  btnConfirmar.addEventListener('click', async () => {
    btnConfirmar.disabled = true;
    btnConfirmar.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Confirmando matricula...';

    try {
      await Api.llamar('/matriculas', {
        metodo: 'POST',
        cuerpo: { seccionesIds: [...seleccion] }
      });
      window.location.href = 'dashboard.html#comprobantes';
    } catch (error) {
      hayError = true;
      validacionOk = false;
      btnConfirmar.innerHTML = textoBotonConfirmar;
      pintarValidacion('bad', 'No se pudo confirmar la matrícula', error.message);
    }
  });

  const cargar = async () => {
    try {
      const [rUsuario, rPeriodo, rMatricula, rSecciones, rVentana] = await Promise.all([
        Api.llamar('/auth/me'),
        Api.llamar('/periodo-actual'),
        Api.llamar('/matriculas/me'),
        Api.llamar('/secciones'),
        Api.llamar('/matriculas/me/ventana')
      ]);

      const usuario = rUsuario.usuario;
      periodo = rPeriodo.periodo;
      const matricula = rMatricula.matricula;
      MAX_CREDITOS = periodo ? periodo.maxCreditos : 18;

      Api.pintarTopbar(usuario, periodo);
      pintarVentana(rVentana);
      $('#planCarrera').textContent = usuario.carreraId ? usuario.carreraId.nombre : '—';
      $('#planDetalle').textContent = usuario.carreraId ? `Código de carrera ${usuario.carreraId.codigo}` : '';
      $('#planPeriodo').textContent = periodo ? `Matrícula abierta · ${periodo.nombre}` : 'Matrícula cerrada';
      $('#planFechas').textContent = periodo
        ? `Del ${Api.fmtFecha(periodo.inicioMatricula)} al ${Api.fmtFecha(periodo.finMatricula)}`
        : 'No hay un período abierto';

      matriculadas = matricula ? matricula.secciones : [];
      creditosBase = matricula ? matricula.totalCreditos : 0;
      const matriculadasIds = new Set(matriculadas.map((m) => String(m.seccionId)));
      const codigosMatriculados = new Set(matriculadas.map((m) => m.codigoAsignatura));
      const aprobadas = new Set((usuario.asignaturasAprobadasIds || []).map((a) => String(a._id)));

      porId.clear();
      rSecciones.secciones.forEach((sec) => porId.set(String(sec._id), sec));
      $('#listaOferta').innerHTML = rSecciones.secciones
        .map((sec) => tarjetaHTML(sec, estadoDe(sec, matriculadasIds, codigosMatriculados, aprobadas), aprobadas))
        .join('');

      if (!rSecciones.secciones.length) {
        $('#ofertaVacia').innerHTML = '<i class="bi bi-calendar-x"></i><strong>No hay secciones disponibles</strong>' +
          (periodo ? 'Todavía no hay secciones publicadas para este período.' : 'No hay un período de matrícula abierto.');
      }

      [...seleccion].forEach((id) => { if (!porId.has(id)) seleccion.delete(id); });
      render();
      if (!rSecciones.secciones.length) $('#ofertaVacia').classList.remove('d-none');
    } catch (error) {
      mostrarAlerta('No se pudo cargar la oferta', error.message);
    }
  };

  cargar();
})();
