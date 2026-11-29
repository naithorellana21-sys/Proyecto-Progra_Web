const asignaturaService = require('../services/asignaturaService');
const seccionService = require('../services/seccionService');

const listarAsignaturas = async (req, res) => {
  const asignaturas = await asignaturaService.listar(req.query, false);
  res.status(200).json({ exito: true, asignaturas });
};

const listarSecciones = async (req, res) => {
  const secciones = await seccionService.listar(req.query, false);
  res.status(200).json({ exito: true, secciones });
};

module.exports = { listarAsignaturas, listarSecciones };