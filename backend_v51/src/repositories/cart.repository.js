const Cart = require('../models/cart.model');

class CartRepository {
  // Carrito del usuario; lo crea si todavía no existe
  findOrCreateByUser(usuarioId) {
    return Cart.findOneAndUpdate(
      { user: usuarioId },
      { $setOnInsert: { user: usuarioId, totalItems: 0 } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();
  }

  // Carrito del usuario dentro de la transacción del checkout (no lo crea: si no existe, no hay nada que comprar)
  findByUser(usuarioId, session) {
    return Cart.findOne({ user: usuarioId }).session(session ?? null).lean();
  }

  updateTotalItems(cartId, totalItems, session) {
    return Cart.updateOne({ _id: cartId }, { totalItems }, { session });
  }

  // Sube la versión solo si el carrito sigue en la versión que se leyó.
  // Si otra petición lo cambió antes, no hace nada y devuelve false.
  // Los carritos antiguos no tienen campo version: en ese caso se busca el valor null.
  async incrementVersionIfMatches(cartId, versionLeida) {
    const resultado = await Cart.updateOne(
      { _id: cartId, version: versionLeida ?? null },
      { $inc: { version: 1 } }
    );
    return resultado.matchedCount === 1;
  }
}

module.exports = new CartRepository();
