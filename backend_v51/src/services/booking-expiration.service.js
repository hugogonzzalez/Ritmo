const { expirarReservasPendientes } = require('./checkout.service');

// Lo llama el temporizador de server.js cada minuto: caduca las reservas que no se pagaron a tiempo
const expirarReservasVencidas = async () => {
  const { expiredCount } = await expirarReservasPendientes();
  return expiredCount;
};

module.exports = { expirarReservasVencidas };
