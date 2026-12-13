const CartItem = require('../models/cart-item.model');

class CartItemRepository {
  // Líneas del carrito con la sesión y el concierto (la más antigua primero).
  // Con session, la lectura forma parte de la transacción del checkout.
  findByCart(cartId, session) {
    return CartItem.find({ cart: cartId })
      .sort({ createdAt: 1 })
      .session(session ?? null)
      .populate({
        path: 'variant',
        select: 'name price quantity sold isActive performanceId',
        populate: {
          path: 'performanceId',
          select: 'city startsAt endsAt capacity bookedParticipants reservedParticipants status isActive concertId',
          populate: { path: 'concertId', select: 'title slug images isActive' }
        }
      })
      .lean();
  }

  findByCartAndVariant(cartId, variantId) {
    return CartItem.findOne({ cart: cartId, variant: variantId }).lean();
  }

  findByIdAndCart(itemId, cartId) {
    return CartItem.findOne({ _id: itemId, cart: cartId }).lean();
  }

  create(datos) {
    return CartItem.create(datos);
  }

  updateQuantity(itemId, quantity) {
    return CartItem.updateOne({ _id: itemId }, { quantity });
  }

  deleteByIdAndCart(itemId, cartId) {
    return CartItem.deleteOne({ _id: itemId, cart: cartId });
  }

  deleteByCart(cartId, session) {
    return CartItem.deleteMany({ cart: cartId }, { session });
  }
}

module.exports = new CartItemRepository();
