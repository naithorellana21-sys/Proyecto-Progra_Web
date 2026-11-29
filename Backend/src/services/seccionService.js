const Seccion = require('../models/Seccion');
const Asignatura = require('../models/Asignatura');
const Periodo = require('../models/Periodo');
const ErrorApp = require('../utils/ErrorApp');
const escaparRegex = require('../utils/escaparRegex');
const tomarCampos = require('../utils/tomarCampos');

const CAMPOS_CREAR = ['asignaturaId', 'periodoId', 'codigoSeccion', 'docente', 'horario', 'aula', 'cupoMaximo'];
const CAMPOS_EDITAR = ['codigoSeccion', 'docente', 'horario', 'aula', 'cupoMaximo'];

const agregarCupos = (seccion) => ({
  ...seccion,
  cuposDisponibles: seccion.cupoMaximo - seccion.matriculados
});

const validarHorario = (horario) => {
  if (!Array.isArray(horario) || horario.length === 0) {
    throw new ErrorApp('La sección necesita al menos un horario', 400);
  }
  horario.forEach((bloque) => {
    if (bloque.horaFin <= bloque.horaInicio) {
      throw new ErrorApp('La hora de fin debe ser posterior a la hora de inicio', 400);
    }
  });
};

const validarCupo = (cupoMaximo) => {
  if (!Number.isInteger(Number(cupoMaximo)) || Number(cupoMaximo) < 1) {
    throw new ErrorApp('El cupo máximo debe ser un número entero mayor a cero', 400);
  }
};

const listar = async ({ q, periodoId, dia, soloDisponibles } = {}, esAdmin = false) => {
  const filtro = {};

  if (!esAdmin) filtro.estado = 'activo';

  if (periodoId) {
    filtro.periodoId = String(periodoId);
  } else if (!esAdmin) {
    const abierto = await Periodo.findOne({ estado: 'abierto' });
    if (!abierto) return [];
    filtro.periodoId = abierto._id;
  }

  if (dia) filtro['horario.dia'] = String(dia);

  if (soloDisponibles === 'true') {
    filtro.$expr = { $lt: ['$matriculados', '$cupoMaximo'] };
  }

  if (q) {
    const regex = new RegExp(escaparRegex(String(q).trim()), 'i');
    const asignaturas = await Asignatura.find({ $or: [{ codigo: regex }, { nombre: regex }] }).select('_id');
    filtro.asignaturaId = { $in: asignaturas.map((a) => a._id) };
  }

  const secciones = await Seccion.find(filtro)
    .populate({
      path: 'asignaturaId',
      select: 'codigo nombre creditos prerrequisitosIds estado',
      populate: { path: 'prerrequisitosIds', select: 'codigo nombre' }
    })
    .populate('periodoId', 'nombre estado')
    .lean();

  return secciones
    .filter((s) => esAdmin || (s.asignaturaId && s.asignaturaId.estado === 'activo'))
    .map(agregarCupos)
    .sort((a, b) =>
      (a.asignaturaId?.codigo || '').localeCompare(b.asignaturaId?.codigo || '') ||
      a.codigoSeccion.localeCompare(b.codigoSeccion)
    );
};

const crear = async (datos) => {
  const campos = tomarCampos(datos, CAMPOS_CREAR);

  if (!campos.asignaturaId || !campos.periodoId || !campos.codigoSeccion ||
      !campos.docente || !campos.aula || !campos.cupoMaximo) {
    throw new ErrorApp('Asignatura, período, código, docente, aula y cupo son obligatorios', 400);
  }

  validarHorario(campos.horario);
  validarCupo(campos.cupoMaximo);

  const asignatura = await Asignatura.findById(campos.asignaturaId);
  if (!asignatura || asignatura.estado !== 'activo') {
    throw new ErrorApp('La asignatura no existe o no está activa', 400);
  }

  const periodo = await Periodo.findById(campos.periodoId);
  if (!periodo) throw new ErrorApp('El período no existe', 400);
  if (periodo.estado === 'cerrado') {
    throw new ErrorApp('No se pueden crear secciones en un período cerrado', 400);
  }

  return Seccion.create({ ...campos, matriculados: 0 });
};

const actualizar = async (id, datos) => {
  const seccion = await Seccion.findById(id);
  if (!seccion) throw new ErrorApp('Sección no encontrada', 404);

  const campos = tomarCampos(datos, CAMPOS_EDITAR);

  if (campos.horario !== undefined) {
    validarHorario(campos.horario);
    if (seccion.matriculados > 0) {
      throw new ErrorApp('No se puede cambiar el horario de una sección con estudiantes matriculados', 409);
    }
  }

  if (campos.cupoMaximo !== undefined) {
    validarCupo(campos.cupoMaximo);
    if (Number(campos.cupoMaximo) < seccion.matriculados) {
      throw new ErrorApp(`El cupo no puede ser menor a los ${seccion.matriculados} estudiantes ya matriculados`, 409);
    }
  }

  seccion.set(campos);
  return seccion.save();
};

const cambiarEstado = async (id, estado) => {
  if (!['activo', 'inactivo'].includes(estado)) {
    throw new ErrorApp('El estado debe ser "activo" o "inactivo"', 400);
  }

  const seccion = await Seccion.findByIdAndUpdate(id, { estado }, { new: true });
  if (!seccion) throw new ErrorApp('Sección no encontrada', 404);
  return seccion;
};

const reporteOcupacion = async ({ periodoId } = {}) => {
  const filtro = {};

  if (periodoId) {
    filtro.periodoId = String(periodoId);
  } else {
    const abierto = await Periodo.findOne({ estado: 'abierto' });
    if (abierto) filtro.periodoId = abierto._id;
  }

  const secciones = await Seccion.find(filtro).populate('asignaturaId', 'codigo nombre').lean();

  const detalle = secciones
    .map((s) => ({
      seccionId: s._id,
      asignatura: s.asignaturaId ? `${s.asignaturaId.codigo} - ${s.asignaturaId.nombre}` : null,
      codigoSeccion: s.codigoSeccion,
      docente: s.docente,
      cupoMaximo: s.cupoMaximo,
      matriculados: s.matriculados,
      cuposDisponibles: s.cupoMaximo - s.matriculados,
      porcentajeOcupacion: Math.round((s.matriculados / s.cupoMaximo) * 100),
      llena: s.matriculados >= s.cupoMaximo,
      estado: s.estado
    }))
    .sort((a, b) => b.porcentajeOcupacion - a.porcentajeOcupacion);

  return {
    resumen: {
      totalSecciones: detalle.length,
      seccionesLlenas: detalle.filter((s) => s.llena).length,
      totalMatriculados: detalle.reduce((suma, s) => suma + s.matriculados, 0)
    },
    secciones: detalle
  };
};

module.exports = { listar, crear, actualizar, cambiarEstado, reporteOcupacion };