const Performance = require('../models/performance.model');
const Venue = require('../models/venue.model');

// Rellena capacity y reservedParticipants en sesiones creadas antes de esta versión.
// Es idempotente: si ya están rellenas, no cambia nada.
const backfillCapacidadSesiones = async () => {
  const sinCapacidad = await Performance.find({ capacity: null }).setOptions({ includeDeleted: true }).select('venueId').lean();
  for (const sesion of sinCapacidad) {
    const sala = await Venue.findById(sesion.venueId).setOptions({ includeDeleted: true }).lean();
    await Performance.updateOne({ _id: sesion._id }, { capacity: sala?.capacity ?? 0 });
  }
  await Performance.updateMany({ reservedParticipants: { $exists: false } }, { $set: { reservedParticipants: 0 } });
  await Performance.updateMany({ bookedParticipants: { $exists: false } }, { $set: { bookedParticipants: 0 } });
  return sinCapacidad.length;
};

module.exports = { backfillCapacidadSesiones };
