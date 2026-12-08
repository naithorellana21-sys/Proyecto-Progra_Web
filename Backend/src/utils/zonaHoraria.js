const DESFASE_HORAS = 6;
const MS_POR_HORA = 60 * 60 * 1000;

const aFechaLocal = (fecha, hora) => new Date(`${fecha}T${hora}-06:00`);

const partesLocales = (fecha) => {
  const iso = new Date(new Date(fecha).getTime() - DESFASE_HORAS * MS_POR_HORA).toISOString();
  return { fecha: iso.slice(0, 10), hora: iso.slice(11, 16) };
};

const fechaValida = (texto) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(texto))) return false;
  const fecha = aFechaLocal(texto, '00:00:00');
  return !Number.isNaN(fecha.getTime()) && partesLocales(fecha).fecha === texto;
};

const formatearLocal = (fecha) => {
  const { fecha: dia, hora } = partesLocales(fecha);
  const [anio, mes, diaMes] = dia.split('-');
  const [h, min] = hora.split(':').map(Number);
  const sufijo = h >= 12 ? 'p. m.' : 'a. m.';
  const hora12 = h % 12 || 12;
  return `${diaMes}/${mes}/${anio} a las ${hora12}:${String(min).padStart(2, '0')} ${sufijo}`;
};

module.exports = { aFechaLocal, partesLocales, fechaValida, formatearLocal };
