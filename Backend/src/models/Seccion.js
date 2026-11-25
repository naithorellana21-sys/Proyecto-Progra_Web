const mongoose = require('mongoose');

const horarioSchema = new mongoose.Schema({
  dia: {
    type: String,
    enum: ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'],
    required: true
  },
  horaInicio: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  horaFin: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ }
}, { _id: false });

const seccionSchema = new mongoose.Schema({
  asignaturaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Asignatura', required: true },
  periodoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Periodo', required: true },
  codigoSeccion: { type: String, required: true, trim: true },
  docente: { type: String, required: true, trim: true },
  horario: { type: [horarioSchema], validate: v => v.length > 0 },
  aula: { type: String, required: true, trim: true },
  cupoMaximo: { type: Number, required: true, min: 1 },
  matriculados: { type: Number, default: 0, min: 0 },
  estado: { type: String, enum: ['activo', 'inactivo'], default: 'activo' }
}, {
  collection: 'secciones',
  timestamps: { createdAt: 'creadoEn', updatedAt: 'actualizadoEn' }
});

seccionSchema.index({ asignaturaId: 1, periodoId: 1, codigoSeccion: 1 }, { unique: true });

module.exports = mongoose.model('Seccion', seccionSchema);