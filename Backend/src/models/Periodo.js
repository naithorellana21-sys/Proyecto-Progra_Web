const mongoose = require('mongoose');

const periodoSchema = new mongoose.Schema({
  nombre: { type: String, required: true, unique: true, trim: true },
  fechaInicio: { type: Date, required: true },
  inicioMatricula: { type: Date, required: true },
  finMatricula: { type: Date, required: true },
  fechaLimiteRetiro: { type: Date, required: true },
  maxCreditos: { type: Number, default: 18, min: 1 },
  estado: { type: String, enum: ['borrador', 'abierto', 'cerrado'], default: 'borrador' }
}, {
  collection: 'periodos',
  timestamps: { createdAt: 'creadoEn', updatedAt: 'actualizadoEn' }
});

module.exports = mongoose.model('Periodo', periodoSchema);