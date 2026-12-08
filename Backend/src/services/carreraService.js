const Carrera = require('../models/Carrera');

const listarActivas = async () => Carrera.find({ estado: 'activo' }).sort({ nombre: 1 });

module.exports = { listarActivas };
