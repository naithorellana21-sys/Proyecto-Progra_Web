const Usuario = require('../models/Usuario');
const Matricula = require('../models/Matricula');
const Periodo = require('../models/Periodo');
const ErrorApp = require('../utils/ErrorApp');

// Lista los estudiantes con el resumen de su matrícula en el período abierto
const listar = async () => {
  const estudiantes = await Usuario.find({ rol: 'estudiante' })
    .populate('carreraId', 'nombre codigo')
    .sort({ apellidos: 1, nombres: 1 })
    .lean();

  const abierto = await Periodo.findOne({ estado: 'abierto' });
  const matriculas = abierto ? await Matricula.find({ periodoId: abierto._id }).lean() : [];
  const porEstudiante = new Map(matriculas.map((m) => [String(m.estudianteId), m]));

  return estudiantes.map((e) => {
    const m = porEstudiante.get(String(e._id));
    return {
      _id: e._id,
      nombres: e.nombres,
      apellidos: e.apellidos,
      correo: e.correo,
      numeroCuenta: e.numeroCuenta,
      carrera: e.carreraId ? e.carreraId.nombre : '',
      indice: e.indice ?? 0,
      estado: e.estado,
      matricula: m ? { estado: m.estado, totalCreditos: m.totalCreditos } : null
    };
  });
};

const asignarIndice = async (id, indice) => {
  if (indice === undefined || indice === null || indice === '' || !Number.isFinite(Number(indice))) {
    throw new ErrorApp('El índice debe ser un número', 400);
  }
  if (Number(indice) < 0 || Number(indice) > 100) {
    throw new ErrorApp('El índice debe estar entre 0 y 100', 400);
  }

  const estudiante = await Usuario.findOneAndUpdate(
    { _id: id, rol: 'estudiante' },
    { indice: Number(indice) },
    { new: true, runValidators: true }
  );
  if (!estudiante) throw new ErrorApp('Estudiante no encontrado', 404);

  return { _id: estudiante._id, indice: estudiante.indice };
};

module.exports = { listar, asignarIndice };
