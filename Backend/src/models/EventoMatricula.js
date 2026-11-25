const mongoose = require('mongoose');

const eventoMatriculaSchema = new mongoose.Schema({
  matriculaId: { type: mongoose.Schema.Types.ObjectId, ref: 'Matricula', required: true },
  estudianteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
  seccionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Seccion', required: true },
  accion: { type: String, enum: ['matricula', 'retiro'], required: true },
  motivo: { type: String, trim: true },
  realizadoPor: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true }
}, {
  collection: 'eventosMatricula',
  timestamps: { createdAt: 'creadoEn', updatedAt: false }
});

module.exports = mongoose.model('EventoMatricula', eventoMatriculaSchema);