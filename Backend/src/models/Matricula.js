const mongoose = require('mongoose');

const seccionMatriculadaSchema = new mongoose.Schema({
  seccionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Seccion', required: true },
  asignaturaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Asignatura', required: true },
  creditos: { type: Number, required: true },
  estado: { type: String, enum: ['matriculada', 'retirada'], default: 'matriculada' },
  fechaMatricula: { type: Date, default: Date.now },
  fechaRetiro: { type: Date }
}, { _id: false });

const matriculaSchema = new mongoose.Schema({
  codigo: { type: String, required: true, unique: true },
  estudianteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
  periodoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Periodo', required: true },
  estado: { type: String, enum: ['activa', 'cancelada'], default: 'activa' },
  fechaConfirmacion: { type: Date, default: Date.now },
  totalCreditos: { type: Number, default: 0, min: 0 },
  secciones: [seccionMatriculadaSchema]
}, {
  collection: 'matriculas',
  timestamps: { createdAt: 'creadoEn', updatedAt: 'actualizadoEn' }
});

matriculaSchema.index({ estudianteId: 1, periodoId: 1 }, { unique: true });

module.exports = mongoose.model('Matricula', matriculaSchema);