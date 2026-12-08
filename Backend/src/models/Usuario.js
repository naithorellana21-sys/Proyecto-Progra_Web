const mongoose = require('mongoose');

const usuarioSchema = new mongoose.Schema({
  nombres: { type: String, required: true, trim: true },
  apellidos: { type: String, required: true, trim: true },
  correo: { type: String, required: true, unique: true, lowercase: true, trim: true },
  numeroCuenta: { type: String, required: true, unique: true, trim: true },
  contrasenaHash: { type: String, required: true },
  carreraId: { type: mongoose.Schema.Types.ObjectId, ref: 'Carrera', required: true },
  rol: { type: String, enum: ['estudiante', 'administrador'], default: 'estudiante' },
  estado: { type: String, enum: ['activo', 'inactivo'], default: 'activo' },
  indice: { type: Number, default: 0, min: 0, max: 100 },
  asignaturasAprobadasIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Asignatura' }]
}, {
  collection: 'usuarios',
  timestamps: { createdAt: 'creadoEn', updatedAt: 'actualizadoEn' }
});

usuarioSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.contrasenaHash;
    return ret;
  }
});

module.exports = mongoose.model('Usuario', usuarioSchema);