const Asignatura = require('../models/Asignatura');
const Carrera = require('../models/Carrera');
const ErrorApp = require('../utils/ErrorApp');
const escaparRegex = require('../utils/escaparRegex');
const tomarCampos = require('../utils/tomarCampos');

const CAMPOS = ['codigo', 'nombre', 'creditos', 'descripcion', 'prerrequisitosIds', 'carreraId'];

const listar = async ({ q, carreraId, estado } = {}, esAdmin = false) => {
  const filtro = {};

  if (!esAdmin) filtro.estado = 'activo';
  else if (estado) filtro.estado = String(estado);

  if (carreraId) filtro.carreraId = String(carreraId);

  if (q) {
    const regex = new RegExp(escaparRegex(String(q).trim()), 'i');
    filtro.$or = [{ codigo: regex }, { nombre: regex }];
  }

  return Asignatura.find(filtro)
    .populate('carreraId', 'nombre codigo')
    .populate('prerrequisitosIds', 'codigo nombre')
    .sort({ codigo: 1 });
};

const validarReferencias = async ({ carreraId, prerrequisitosIds }, idPropio) => {
  if (carreraId) {
    const carrera = await Carrera.findById(carreraId);
    if (!carrera || carrera.estado !== 'activo') {
      throw new ErrorApp('La carrera no existe o no está activa', 400);
    }
  }

  if (prerrequisitosIds !== undefined) {
    if (!Array.isArray(prerrequisitosIds)) {
      throw new ErrorApp('Los prerrequisitos deben enviarse como una lista', 400);
    }
    const ids = prerrequisitosIds.map(String);
    if (idPropio && ids.includes(String(idPropio))) {
      throw new ErrorApp('Una asignatura no puede ser prerrequisito de sí misma', 400);
    }
    const existentes = await Asignatura.countDocuments({ _id: { $in: ids } });
    if (existentes !== new Set(ids).size) {
      throw new ErrorApp('Alguno de los prerrequisitos no existe', 400);
    }
  }
};

const crear = async (datos) => {
  const campos = tomarCampos(datos, CAMPOS);

  if (!campos.codigo || !campos.nombre || !campos.creditos || !campos.carreraId) {
    throw new ErrorApp('Código, nombre, créditos y carrera son obligatorios', 400);
  }

  await validarReferencias(campos);
  return Asignatura.create(campos);
};

const actualizar = async (id, datos) => {
  const asignatura = await Asignatura.findById(id);
  if (!asignatura) throw new ErrorApp('Asignatura no encontrada', 404);

  const campos = tomarCampos(datos, CAMPOS);
  await validarReferencias(campos, asignatura._id);

  asignatura.set(campos);
  return asignatura.save();
};

const cambiarEstado = async (id, estado) => {
  if (!['activo', 'inactivo'].includes(estado)) {
    throw new ErrorApp('El estado debe ser "activo" o "inactivo"', 400);
  }

  const asignatura = await Asignatura.findByIdAndUpdate(id, { estado }, { new: true });
  if (!asignatura) throw new ErrorApp('Asignatura no encontrada', 404);
  return asignatura;
};

module.exports = { listar, crear, actualizar, cambiarEstado };