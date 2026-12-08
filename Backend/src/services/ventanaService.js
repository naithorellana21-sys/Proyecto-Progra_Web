const VentanaMatricula = require('../models/VentanaMatricula');
const Periodo = require('../models/Periodo');
const ErrorApp = require('../utils/ErrorApp');
const tomarCampos = require('../utils/tomarCampos');
const { aFechaLocal, partesLocales, fechaValida, formatearLocal } = require('../utils/zonaHoraria');

const HORA_INICIO_TANDA = { manana: '09:00:00', tarde: '13:00:00' };
const HORA_FIN = '23:59:59';
const CAMPOS_CREAR = ['periodoId', 'fecha', 'tanda', 'indiceMinimo', 'indiceMaximo'];
const CAMPOS_EDITAR = ['fecha', 'tanda', 'indiceMinimo', 'indiceMaximo'];

const esNumero = (valor) => valor !== undefined && valor !== null && valor !== '' && Number.isFinite(Number(valor));

const tandaDe = (inicio) => {
  const { hora } = partesLocales(inicio);
  if (hora === '09:00') return 'manana';
  if (hora === '13:00') return 'tarde';
  return 'personalizada';
};

const momentoDe = (ventana, ahora = new Date()) => {
  if (ahora < ventana.inicio) return 'pendiente';
  if (ahora > ventana.fin) return 'finalizada';
  return 'abierta';
};

const aVista = (ventana) => {
  const datos = typeof ventana.toObject === 'function' ? ventana.toObject() : ventana;
  return {
    ...datos,
    fecha: partesLocales(datos.inicio).fecha,
    tanda: tandaDe(datos.inicio),
    momento: momentoDe(datos)
  };
};

const validarHorario = (fecha, tanda) => {
  if (!fechaValida(fecha)) {
    throw new ErrorApp('La fecha no es válida, usa el formato AAAA-MM-DD', 400);
  }
  if (!HORA_INICIO_TANDA[tanda]) {
    throw new ErrorApp('La tanda debe ser "manana" o "tarde"', 400);
  }
};

const validarIndices = (indiceMinimo, indiceMaximo) => {
  if (!esNumero(indiceMinimo) || !esNumero(indiceMaximo)) {
    throw new ErrorApp('El índice mínimo y el máximo son obligatorios', 400);
  }
  const minimo = Number(indiceMinimo);
  const maximo = Number(indiceMaximo);
  if (minimo < 0 || maximo > 100) {
    throw new ErrorApp('Los índices deben estar entre 0 y 100', 400);
  }
  if (minimo > maximo) {
    throw new ErrorApp('El índice mínimo no puede ser mayor al máximo', 400);
  }
};

const validarContraPeriodo = (periodo, inicio, fin) => {
  if (fin <= periodo.inicioMatricula || inicio >= periodo.finMatricula) {
    throw new ErrorApp(
      `La ventana queda fuera de las fechas de matrícula del período (del ${formatearLocal(periodo.inicioMatricula)} al ${formatearLocal(periodo.finMatricula)})`,
      400
    );
  }
};

const validarSolape = async (periodoId, indiceMinimo, indiceMaximo, idPropio) => {
  const filtro = {
    periodoId,
    estado: 'activa',
    indiceMinimo: { $lte: indiceMaximo },
    indiceMaximo: { $gte: indiceMinimo }
  };
  if (idPropio) filtro._id = { $ne: idPropio };

  const otra = await VentanaMatricula.findOne(filtro);
  if (otra) {
    throw new ErrorApp(
      `El rango de índice ${indiceMinimo} a ${indiceMaximo} se cruza con la ventana de ${otra.indiceMinimo} a ${otra.indiceMaximo} (${formatearLocal(otra.inicio)})`,
      409
    );
  }
};

const listar = async ({ periodoId } = {}) => {
  const filtro = periodoId ? { periodoId: String(periodoId) } : {};
  const ventanas = await VentanaMatricula.find(filtro)
    .populate('periodoId', 'nombre estado')
    .sort({ inicio: 1, indiceMinimo: -1 });
  return ventanas.map(aVista);
};

const crear = async (datos) => {
  const campos = tomarCampos(datos, CAMPOS_CREAR);

  if (!campos.periodoId) throw new ErrorApp('El período es obligatorio', 400);
  validarHorario(campos.fecha, campos.tanda);
  validarIndices(campos.indiceMinimo, campos.indiceMaximo);

  const periodo = await Periodo.findById(campos.periodoId);
  if (!periodo) throw new ErrorApp('El período no existe', 400);
  if (periodo.estado === 'cerrado') {
    throw new ErrorApp('No se pueden crear ventanas en un período cerrado', 400);
  }

  const inicio = aFechaLocal(campos.fecha, HORA_INICIO_TANDA[campos.tanda]);
  const fin = aFechaLocal(campos.fecha, HORA_FIN);
  const indiceMinimo = Number(campos.indiceMinimo);
  const indiceMaximo = Number(campos.indiceMaximo);

  validarContraPeriodo(periodo, inicio, fin);
  await validarSolape(periodo._id, indiceMinimo, indiceMaximo);

  const ventana = await VentanaMatricula.create({
    periodoId: periodo._id,
    inicio,
    fin,
    indiceMinimo,
    indiceMaximo
  });
  return aVista(ventana);
};

const actualizar = async (id, datos) => {
  const ventana = await VentanaMatricula.findById(id);
  if (!ventana) throw new ErrorApp('Ventana no encontrada', 404);

  const periodo = await Periodo.findById(ventana.periodoId);
  if (periodo.estado === 'cerrado') {
    throw new ErrorApp('No se pueden modificar ventanas de un período cerrado', 409);
  }

  const campos = tomarCampos(datos, CAMPOS_EDITAR);

  let inicio = ventana.inicio;
  let fin = ventana.fin;
  if (campos.fecha !== undefined || campos.tanda !== undefined) {
    const fecha = campos.fecha ?? partesLocales(ventana.inicio).fecha;
    const tanda = campos.tanda ?? tandaDe(ventana.inicio);
    validarHorario(fecha, tanda);
    inicio = aFechaLocal(fecha, HORA_INICIO_TANDA[tanda]);
    fin = aFechaLocal(fecha, HORA_FIN);
    validarContraPeriodo(periodo, inicio, fin);
  }

  const indiceMinimo = campos.indiceMinimo ?? ventana.indiceMinimo;
  const indiceMaximo = campos.indiceMaximo ?? ventana.indiceMaximo;
  validarIndices(indiceMinimo, indiceMaximo);

  if (ventana.estado === 'activa') {
    await validarSolape(ventana.periodoId, Number(indiceMinimo), Number(indiceMaximo), ventana._id);
  }

  ventana.set({ inicio, fin, indiceMinimo: Number(indiceMinimo), indiceMaximo: Number(indiceMaximo) });
  await ventana.save();
  return aVista(ventana);
};

const cambiarEstado = async (id, estado) => {
  if (!['activa', 'inactiva'].includes(estado)) {
    throw new ErrorApp('El estado debe ser "activa" o "inactiva"', 400);
  }

  const ventana = await VentanaMatricula.findById(id);
  if (!ventana) throw new ErrorApp('Ventana no encontrada', 404);

  if (estado === 'activa') {
    await validarSolape(ventana.periodoId, ventana.indiceMinimo, ventana.indiceMaximo, ventana._id);
  }

  ventana.estado = estado;
  await ventana.save();
  return aVista(ventana);
};

const eliminar = async (id) => {
  const ventana = await VentanaMatricula.findByIdAndDelete(id);
  if (!ventana) throw new ErrorApp('Ventana no encontrada', 404);
};

const buscarParaIndice = (periodoId, indice) =>
  VentanaMatricula.findOne({
    periodoId,
    estado: 'activa',
    indiceMinimo: { $lte: indice },
    indiceMaximo: { $gte: indice }
  });

const consultarEstudiante = async (estudiante) => {
  const indice = estudiante.indice ?? 0;
  const periodo = await Periodo.findOne({ estado: 'abierto' });

  if (!periodo) {
    return { indice, estado: 'sin_periodo', ventana: null, calendario: [] };
  }

  const [propia, todas] = await Promise.all([
    buscarParaIndice(periodo._id, indice),
    VentanaMatricula.find({ periodoId: periodo._id, estado: 'activa' }).sort({ inicio: 1, indiceMinimo: -1 })
  ]);

  const vista = (v) => {
    const { fecha, tanda, momento } = aVista(v);
    return {
      _id: v._id,
      fecha,
      tanda,
      momento,
      inicio: v.inicio,
      fin: v.fin,
      indiceMinimo: v.indiceMinimo,
      indiceMaximo: v.indiceMaximo,
      esMia: Boolean(propia) && String(propia._id) === String(v._id)
    };
  };

  return {
    indice,
    estado: propia ? momentoDe(propia) : 'sin_ventana',
    ventana: propia ? vista(propia) : null,
    calendario: todas.map(vista)
  };
};

const exigirVentana = async (estudiante, periodo) => {
  const indice = estudiante.indice ?? 0;
  const ventana = await buscarParaIndice(periodo._id, indice);

  if (!ventana) {
    throw new ErrorApp(
      `No hay una ventana de matrícula asignada a tu índice (${indice}). Comunícate con el administrador académico`,
      403
    );
  }

  const ahora = new Date();
  if (ahora < ventana.inicio) {
    throw new ErrorApp(`Tu ventana de matrícula abre el ${formatearLocal(ventana.inicio)}`, 403);
  }
  if (ahora > ventana.fin) {
    throw new ErrorApp(`Tu ventana de matrícula terminó el ${formatearLocal(ventana.fin)}`, 403);
  }
};

module.exports = { listar, crear, actualizar, cambiarEstado, eliminar, consultarEstudiante, exigirVentana };
