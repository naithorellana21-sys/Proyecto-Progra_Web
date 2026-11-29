const tomarCampos = (origen = {}, campos) => {
  const resultado = {};
  campos.forEach((campo) => {
    if (origen[campo] !== undefined) resultado[campo] = origen[campo];
  });
  return resultado;
};

module.exports = tomarCampos;