const Booking = require('../models/booking.model');

// Una reserva está "activa" si está pendiente de pago o ya confirmada: en ese caso no se puede
// desactivar ni eliminar la variante, la sesión o el concierto que la contiene.
const ESTADOS_ACTIVOS = ['pending_payment', 'confirmed'];

// filtro: { variantId } | { performanceId } | { concertId }
const hayReservasActivas = async (filtro) => Booking.exists({ ...filtro, status: { $in: ESTADOS_ACTIVOS } });

module.exports = { hayReservasActivas };
