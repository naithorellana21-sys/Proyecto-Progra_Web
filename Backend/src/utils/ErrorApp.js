class ErrorApp extends Error {
  constructor(mensaje, codigoHttp = 500) {
    super(mensaje);
    this.codigoHttp = codigoHttp;
  }
}

module.exports = ErrorApp;