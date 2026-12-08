const mongoose = require('mongoose');

const ventanaMatriculaSchema = new mongoose.Schema({
  periodoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Periodo', required: true },
  inicio: { type: Date, required: true },
  fin: { type: Date, required: true },
  indiceMinimo: { type: Number, required: true, min: 0, max: 100 },
  indiceMaximo: { type: Number, required: true, min: 0, max: 100 },
  estado: { type: String, enum: ['activa', 'inactiva'], default: 'activa' }
}, {
  collection: 'ventanasMatricula',
  timestamps: { createdAt: 'creadoEn', updatedAt: 'actualizadoEn' }
});

ventanaMatriculaSchema.index({ periodoId: 1, indiceMinimo: 1, indiceMaximo: 1 });

module.exports = mongoose.model('VentanaMatricula', ventanaMatriculaSchema);
