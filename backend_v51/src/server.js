require('dotenv').config();

const app = require('./app');
const connectDB = require('./config/database');
const { backfillCapacidadSesiones } = require('./services/capacity-backfill.service');
const { expirarReservasVencidas } = require('./services/booking-expiration.service');

const PORT = process.env.PORT || 3000;
const INTERVALO_CADUCIDAD_MS = 60 * 1000;

const startServer = async () => {
  try {
    await connectDB();
    await backfillCapacidadSesiones();
    app.listen(PORT, () => {
      console.log(`API funcionando en http://localhost:${PORT}`);
      console.log('Morgan registra las peticiones en consola y en logs/access.log');

      // Caduca cada minuto las reservas que no se han pagado a tiempo
      setInterval(() => {
        expirarReservasVencidas().catch((error) => console.error('Error al caducar reservas:', error.message));
      }, INTERVALO_CADUCIDAD_MS);
    });
  } catch (error) {
    console.error('Error al iniciar el servidor:', error.message);
    process.exit(1);
  }
};

startServer();
