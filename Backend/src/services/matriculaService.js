const crypto = require('crypto');
const Matricula = require('../models/Matricula');
const Seccion = require('../models/Seccion');
const Periodo = require('../models/Periodo');
const EventoMatricula = require('../models/EventoMatricula');
const ErrorApp = require('../utils/ErrorApp');
const ventanaService = require('./ventanaService');

const generarCodigo = () =>
  `MAT-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

const etiqueta = (seccion) => `${seccion.asignaturaId.codigo} sección ${seccion.codigoSeccion}`;

const chocan = (seccionA, seccionB) =>
  seccionA.horario.some((a) =>
    seccionB.horario.some((b) => a.dia === b.dia && a.horaInicio < b.horaFin && b.horaInicio < a.horaFin)
  );

const normalizarIds = (seccionesIds) => {
  if (!Array.isArray(seccionesIds) || seccionesIds.length === 0) {
    throw new ErrorApp('Debes seleccionar al menos una sección', 400);
  }
  const ids = seccionesIds.map(String);
  if (new Set(ids).size !== ids.length) {
    throw new ErrorApp('Hay secciones repetidas en la selección', 400);
  }
  return ids;
};

const cargar = (filtro) =>
  Matricula.findOne(filtro)
    .sort({ creadoEn: -1 })
    .populate({
      path: 'estudianteId',
      select: 'nombres apellidos correo numeroCuenta',
      populate: { path: 'carreraId', select: 'nombre codigo' }
    })
    .populate('periodoId', 'nombre fechaLimiteRetiro estado')
    .populate({
      path: 'secciones.seccionId',
      select: 'codigoSeccion docente horario aula',
      populate: { path: 'asignaturaId', select: 'codigo nombre creditos' }
    })
    .lean();

const formatear = (m) => {
  const items = m.secciones.map((i) => ({
    seccionId: i.seccionId?._id,
    codigoAsignatura: i.seccionId?.asignaturaId?.codigo,
    asignatura: i.seccionId?.asignaturaId?.nombre,
    codigoSeccion: i.seccionId?.codigoSeccion,
    docente: i.seccionId?.docente,
    aula: i.seccionId?.aula,
    horario: i.seccionId?.horario,
    creditos: i.creditos,
    estado: i.estado,
    fechaMatricula: i.fechaMatricula,
    fechaRetiro: i.fechaRetiro || null
  }));

  const vigentes = items.filter((i) => i.estado === 'matriculada');

  return {
    _id: m._id,
    codigo: m.codigo,
    estado: m.estado,
    estudiante: m.estudianteId,
    periodo: m.periodoId,
    fechaConfirmacion: m.fechaConfirmacion,
    actualizadoEn: m.actualizadoEn,
    totalCreditos: vigentes.reduce((total, i) => total + i.creditos, 0),
    secciones: vigentes,
    retiradas: items.filter((i) => i.estado === 'retirada')
  };
};

const evaluar = async (estudiante, seccionesIds) => {
  const ids = normalizarIds(seccionesIds);

  const periodo = await Periodo.findOne({ estado: 'abierto' });
  if (!periodo) throw new ErrorApp('No hay un período de matrícula abierto', 409);

  const ahora = new Date();
  if (ahora < periodo.inicioMatricula || ahora > periodo.finMatricula) {
    throw new ErrorApp('El período de matrícula no está en curso en esta fecha', 409);
  }

  await ventanaService.exigirVentana(estudiante, periodo);

  const secciones = await Seccion.find({ _id: { $in: ids } }).populate({
    path: 'asignaturaId',
    populate: { path: 'prerrequisitosIds', select: 'codigo nombre' }
  });

  if (secciones.length !== ids.length) {
    throw new ErrorApp('Alguna de las secciones seleccionadas no existe', 404);
  }

  const matricula = await Matricula.findOne({ estudianteId: estudiante._id, periodoId: periodo._id });
  const vigentes = matricula ? matricula.secciones.filter((i) => i.estado === 'matriculada') : [];
  const idsVigentes = vigentes.map((i) => String(i.seccionId));
  const actuales = idsVigentes.length
    ? await Seccion.find({ _id: { $in: idsVigentes } }).populate('asignaturaId', 'codigo nombre')
    : [];

  const conflictos = [];
  const nuevas = [];

  secciones.forEach((s) => {
    if (idsVigentes.includes(String(s._id))) {
      conflictos.push(`Ya estás matriculado en ${etiqueta(s)}`);
    } else {
      nuevas.push(s);
    }
  });

  nuevas.forEach((s) => {
    if (String(s.periodoId) !== String(periodo._id)) {
      conflictos.push(`${etiqueta(s)} no pertenece al período abierto`);
    }
    if (s.estado !== 'activo' || s.asignaturaId.estado !== 'activo') {
      conflictos.push(`${etiqueta(s)} no está disponible`);
    }
    if (s.matriculados >= s.cupoMaximo) {
      conflictos.push(`${etiqueta(s)} no tiene cupos disponibles`);
    }
  });

  const asignaturasVigentes = new Set(actuales.map((s) => String(s.asignaturaId._id)));
  const asignaturasVistas = new Set();
  nuevas.forEach((s) => {
    const asignaturaId = String(s.asignaturaId._id);
    if (asignaturasVigentes.has(asignaturaId) || asignaturasVistas.has(asignaturaId)) {
      conflictos.push(`Ya tienes la asignatura ${s.asignaturaId.codigo} en otra sección`);
    }
    asignaturasVistas.add(asignaturaId);
  });

  const aprobadas = new Set((estudiante.asignaturasAprobadasIds || []).map(String));
  nuevas.forEach((s) => {
    const asignatura = s.asignaturaId;
    if (aprobadas.has(String(asignatura._id))) {
      conflictos.push(`Ya aprobaste ${asignatura.codigo}`);
    }
    const faltantes = asignatura.prerrequisitosIds.filter((p) => !aprobadas.has(String(p._id)));
    if (faltantes.length > 0) {
      conflictos.push(`${asignatura.codigo} requiere haber aprobado: ${faltantes.map((p) => p.codigo).join(', ')}`);
    }
  });

  const creditosActuales = vigentes.reduce((total, i) => total + i.creditos, 0);
  const creditosNuevos = nuevas.reduce((total, s) => total + s.asignaturaId.creditos, 0);
  const totalCreditos = creditosActuales + creditosNuevos;
  if (totalCreditos > periodo.maxCreditos) {
    conflictos.push(`Superarías el máximo de ${periodo.maxCreditos} créditos (tendrías ${totalCreditos})`);
  }

  nuevas.forEach((s, i) => {
    [...actuales, ...nuevas.slice(i + 1)].forEach((otra) => {
      if (chocan(s, otra)) {
        conflictos.push(`Hay choque de horario entre ${etiqueta(s)} y ${etiqueta(otra)}`);
      }
    });
  });

  return { periodo, matricula, nuevas, conflictos, creditosActuales, creditosNuevos, totalCreditos };
};

const validarSeleccion = async (estudiante, seccionesIds) => {
  const c = await evaluar(estudiante, seccionesIds);
  return {
    valido: c.conflictos.length === 0,
    conflictos: c.conflictos,
    creditosActuales: c.creditosActuales,
    creditosSeleccion: c.creditosNuevos,
    creditosResultantes: c.totalCreditos,
    maxCreditos: c.periodo.maxCreditos
  };
};

const liberarCupos = async (ids) => {
  await Promise.all(
    ids.map((id) =>
      Seccion.updateOne({ _id: id, matriculados: { $gt: 0 } }, { $inc: { matriculados: -1 } })
    )
  );
};

const confirmar = async (estudiante, seccionesIds) => {
  const c = await evaluar(estudiante, seccionesIds);
  if (c.conflictos.length > 0) {
    throw new ErrorApp(c.conflictos.join('. '), 409);
  }

  const reservadas = [];
  let matricula;

  try {
    for (const seccion of c.nuevas) {
      const actualizada = await Seccion.findOneAndUpdate(
        { _id: seccion._id, estado: 'activo', $expr: { $lt: ['$matriculados', '$cupoMaximo'] } },
        { $inc: { matriculados: 1 } },
        { new: true }
      );
      if (!actualizada) {
        throw new ErrorApp(`${etiqueta(seccion)} ya no tiene cupos disponibles`, 409);
      }
      reservadas.push(seccion._id);
    }

    matricula = c.matricula || new Matricula({
      codigo: generarCodigo(),
      estudianteId: estudiante._id,
      periodoId: c.periodo._id
    });

    c.nuevas.forEach((s) => {
      matricula.secciones.push({
        seccionId: s._id,
        asignaturaId: s.asignaturaId._id,
        creditos: s.asignaturaId.creditos
      });
    });

    matricula.estado = 'activa';
    matricula.totalCreditos = c.totalCreditos;
    await matricula.save();
  } catch (error) {
    await liberarCupos(reservadas);
    throw error;
  }

  await EventoMatricula.insertMany(
    c.nuevas.map((s) => ({
      matriculaId: matricula._id,
      estudianteId: estudiante._id,
      seccionId: s._id,
      accion: 'matricula',
      realizadoPor: estudiante._id
    }))
  );

  return formatear(await cargar({ _id: matricula._id }));
};

const retirar = async (estudiante, matriculaId, { seccionId, motivo } = {}) => {
  if (!seccionId) throw new ErrorApp('Debes indicar la sección a retirar', 400);

  const matricula = await Matricula.findOne({ _id: matriculaId, estudianteId: estudiante._id })
    .populate('periodoId');
  if (!matricula) throw new ErrorApp('Matrícula no encontrada', 404);

  const periodo = matricula.periodoId;
  if (periodo.estado === 'cerrado' || new Date() > periodo.fechaLimiteRetiro) {
    throw new ErrorApp('El plazo para retirar asignaturas ha terminado', 409);
  }

  const actualizada = await Matricula.findOneAndUpdate(
    { _id: matricula._id, secciones: { $elemMatch: { seccionId, estado: 'matriculada' } } },
    { $set: { 'secciones.$.estado': 'retirada', 'secciones.$.fechaRetiro': new Date() } },
    { new: true }
  );
  if (!actualizada) throw new ErrorApp('No estás matriculado en esa sección', 409);

  await Seccion.updateOne({ _id: seccionId, matriculados: { $gt: 0 } }, { $inc: { matriculados: -1 } });

  const vigentes = actualizada.secciones.filter((i) => i.estado === 'matriculada');
  actualizada.totalCreditos = vigentes.reduce((total, i) => total + i.creditos, 0);
  actualizada.estado = vigentes.length > 0 ? 'activa' : 'cancelada';
  await actualizada.save();

  await EventoMatricula.create({
    matriculaId: matricula._id,
    estudianteId: estudiante._id,
    seccionId,
    accion: 'retiro',
    motivo: motivo ? String(motivo) : undefined,
    realizadoPor: estudiante._id
  });

  return formatear(await cargar({ _id: matricula._id }));
};

const obtenerMia = async (estudiante, { periodoId } = {}) => {
  const filtro = { estudianteId: estudiante._id };

  if (periodoId) {
    filtro.periodoId = String(periodoId);
  } else {
    const abierto = await Periodo.findOne({ estado: 'abierto' });
    if (abierto) filtro.periodoId = abierto._id;
  }

  const matricula = await cargar(filtro);
  return matricula ? formatear(matricula) : null;
};

const comprobante = async (estudiante, matriculaId) => {
  const m = await cargar({ _id: matriculaId, estudianteId: estudiante._id });
  if (!m) throw new ErrorApp('Matrícula no encontrada', 404);

  const f = formatear(m);
  return {
    codigoMatricula: f.codigo,
    estado: f.estado,
    estudiante: f.estudiante,
    periodo: f.periodo?.nombre,
    fechaConfirmacion: f.fechaConfirmacion,
    ultimaActualizacion: f.actualizadoEn,
    generadoEn: new Date(),
    asignaturas: f.secciones,
    totalCreditos: f.totalCreditos,
    retiradas: f.retiradas
  };
};

const historial = async (estudiante) => {
  const eventos = await EventoMatricula.find({ estudianteId: estudiante._id })
    .populate({
      path: 'seccionId',
      select: 'codigoSeccion asignaturaId',
      populate: { path: 'asignaturaId', select: 'codigo nombre' }
    })
    .sort({ creadoEn: -1 })
    .lean();

  return eventos.map((e) => ({
    _id: e._id,
    accion: e.accion,
    fecha: e.creadoEn,
    motivo: e.motivo || null,
    matriculaId: e.matriculaId,
    asignatura: e.seccionId?.asignaturaId
      ? `${e.seccionId.asignaturaId.codigo} - ${e.seccionId.asignaturaId.nombre}`
      : null,
    codigoSeccion: e.seccionId?.codigoSeccion
  }));
};

module.exports = { validarSeleccion, confirmar, retirar, obtenerMia, comprobante, historial };