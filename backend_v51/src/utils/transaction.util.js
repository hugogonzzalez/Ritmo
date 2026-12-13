const mongoose = require('mongoose');

// Máximo de intentos de una transacción (y de reintentos del commit si el resultado es dudoso)
const MAX_INTENTOS = 3;

const tieneEtiqueta = (error, etiqueta) => typeof error?.hasErrorLabel === 'function' && error.hasErrorLabel(etiqueta);

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Ejecuta operacion(session) dentro de una transacción.
// Si MongoDB devuelve un error transitorio, reintenta hasta 3 veces con espera exponencial (100 ms, 200 ms...).
// Si el commit tiene resultado dudoso (UnknownTransactionCommitResult), reintenta solo el commit.
const ejecutarTransaccion = async (operacion) => {
  for (let intento = 0; intento < MAX_INTENTOS; intento += 1) {
    const session = await mongoose.startSession();

    try {
      session.startTransaction({
        readConcern: { level: 'snapshot' },
        writeConcern: { w: 'majority' }
      });

      const resultado = await operacion(session);

      for (let intentoCommit = 0; ; intentoCommit += 1) {
        try {
          await session.commitTransaction();
          return resultado;
        } catch (error) {
          if (tieneEtiqueta(error, 'UnknownTransactionCommitResult') && intentoCommit < MAX_INTENTOS - 1) continue;
          throw error;
        }
      }
    } catch (error) {
      if (session.inTransaction()) await session.abortTransaction();

      if (!tieneEtiqueta(error, 'TransientTransactionError') || intento === MAX_INTENTOS - 1) throw error;
      await esperar(100 * 2 ** intento);
    } finally {
      await session.endSession();
    }
  }

  throw new Error('El bucle de reintentos de la transacción terminó de forma inesperada');
};

module.exports = { ejecutarTransaccion };
