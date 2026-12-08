const Periodo = require('../models/Periodo');
const ErrorApp = require('../utils/ErrorApp');
const tomarCampos = require('../utils/tomarCampos');

const CAMPOS = ['nombre', 'fechaInicio', 'inicioMatricula', 'finMatricula', 'fechaLimiteRetiro', 'maxCreditos'];

const validarFechas = ({ inicioMatricula, finMatricula, fechaLimiteRetiro }) => {
  if (new Date(finMatricula) <= new Date(inicioMatricula)) {
    throw new ErrorApp('El fin de matrícula debe ser posterior al inicio', 400);
  }
  if (new Date(fechaLimiteRetiro) < new Date(inicioMatricula)) {
    throw new ErrorApp('La fecha límite de retiro no puede ser anterior al inicio de matrícula', 400);
  }
};

const listar = async () => Periodo.find().sort({ fechaInicio: -1 });

const obtenerAbierto = async () => Periodo.findOne({ estado: 'abierto' });

const crear = async (datos) => {
  const campos = tomarCampos(datos, CAMPOS);

  if (!campos.nombre || !campos.fechaInicio || !campos.inicioMatricula ||
      !campos.finMatricula || !campos.fechaLimiteRetiro) {
    throw new ErrorApp('El nombre y todas las fechas son obligatorios', 400);
  }

  validarFechas(campos);
  return Periodo.create(campos);
};

const actualizar = async (id, datos) => {
  const periodo = await Periodo.findById(id);
  if (!periodo) throw new ErrorApp('Período no encontrado', 404);

  const campos = tomarCampos(datos, CAMPOS);
  validarFechas({ ...periodo.toObject(), ...campos });

  periodo.set(campos);
  return periodo.save();
};

const cambiarEstado = async (id, estado) => {
  if (!['borrador', 'abierto', 'cerrado'].includes(estado)) {
    throw new ErrorApp('El estado debe ser "borrador", "abierto" o "cerrado"', 400);
  }

  if (estado === 'abierto') {
    const otroAbierto = await Periodo.findOne({ estado: 'abierto', _id: { $ne: id } });
    if (otroAbierto) {
      throw new ErrorApp(`Ya hay un período abierto (${otroAbierto.nombre}). Ciérralo primero`, 409);
    }
  }

  const periodo = await Periodo.findByIdAndUpdate(id, { estado }, { new: true });
  if (!periodo) throw new ErrorApp('Período no encontrado', 404);
  return periodo;
};

module.exports = { listar, obtenerAbierto, crear, actualizar, cambiarEstado };
