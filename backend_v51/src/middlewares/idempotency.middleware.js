const crypto = require('node:crypto');
const AppError = require('../utils/app-error');
const idempotencyKeyRepository = require('../repositories/idempotency-key.repository');

// Cuánto dura un recibo: lo suficiente para cubrir dobles clics y reintentos de red
const DURACION_MS = 10 * 60 * 1000;

// Huella de los datos enviados: sirve para detectar que se reutiliza una clave con otros datos
const huella = (cuerpo) => crypto.createHash('sha256').update(JSON.stringify(cuerpo ?? {})).digest('hex');

const expiracion = () => new Date(Date.now() + DURACION_MS);

// Contesta con lo ya guardado, o avisa si la petición sigue en curso o si la clave se usó con otros datos
const responderExistente = (existente, hash, res) => {
  if (existente.requestHash !== hash) {
    throw new AppError('Esa Idempotency-Key ya se usó con otros datos', 422);
  }
  if (existente.status === 'processing') {
    throw new AppError('Esa petición ya se está procesando', 409);
  }
  res.set('Idempotent-Replayed', 'true');
  return res.status(existente.responseStatus).json(existente.responseBody);
};

// Si no llega la cabecera, la petición se procesa como siempre
const idempotency = async (req, res, next) => {
  const key = req.get('Idempotency-Key');
  if (!key) return next();
  if (key.length > 255) return next(new AppError('Idempotency-Key demasiado larga', 400));

  try {
    const usuarioId = req.user.id;
    const hash = huella(req.body);

    const existente = await idempotencyKeyRepository.findByUserAndKey(usuarioId, key);
    if (existente) return responderExistente(existente, hash, res);

    let recibo;
    try {
      recibo = await idempotencyKeyRepository.create({
        user: usuarioId,
        key,
        requestHash: hash,
        status: 'processing',
        expiresAt: expiracion()
      });
    } catch (error) {
      if (error.code !== 11000) throw error;
      // Otra petición con la misma clave llegó a la vez: se trata como existente
      const otra = await idempotencyKeyRepository.findByUserAndKey(usuarioId, key);
      return responderExistente(otra, hash, res);
    }

    // Se guarda la respuesta solo si todo salió bien (2xx).
    // Si falló, se borra el recibo para que el usuario pueda reintentar.
    const jsonOriginal = res.json.bind(res);
    res.json = (cuerpo) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        idempotencyKeyRepository.markCompleted(recibo._id, res.statusCode, cuerpo, expiracion()).catch(() => {});
      } else {
        idempotencyKeyRepository.remove(recibo._id).catch(() => {});
      }
      return jsonOriginal(cuerpo);
    };

    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = idempotency;
