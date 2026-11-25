const mongoose = require('mongoose');

const asignaturaSchema = new mongoose.Schema({
  codigo: { type: String, required: true, unique: true, uppercase: true, trim: true },
  nombre: { type: String, required: true, trim: true },
  creditos: { type: Number, required: true, min: 1 },
  descripcion: { type: String, trim: true },
  prerrequisitosIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Asignatura' }],
  carreraId: { type: mongoose.Schema.Types.ObjectId, ref: 'Carrera', required: true },
  estado: { type: String, enum: ['activo', 'inactivo'], default: 'activo' }
}, {
  collection: 'asignaturas',
  timestamps: { createdAt: 'creadoEn', updatedAt: 'actualizadoEn' }
});

module.exports = mongoose.model('Asignatura', asignaturaSchema);