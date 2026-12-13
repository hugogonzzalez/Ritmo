const Order = require('../models/order.model');
const User = require('../models/user.model');
const { parseListParams, runPaginatedQuery, escapeRegex } = require('../utils/admin-list.util');

// Criterios de orden permitidos para el listado de pedidos
const ORDER_SORT = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  amount_desc: { amount: -1 },
  amount_asc: { amount: 1 }
};
const ORDER_STATUSES = ['pending', 'paid', 'failed', 'cancelled'];

// Ids de los usuarios cuyo email contiene el texto buscado
const userIdsByEmail = async (search) => {
  const usuarios = await User.find({ email: { $regex: escapeRegex(search), $options: 'i' } }).select('_id').lean();
  return usuarios.map((usuario) => usuario._id);
};

class OrderRepository {
  // Las escrituras reciben la sesión de la transacción
  async create(datos, session) {
    const [orden] = await Order.create([datos], { session });
    return orden;
  }

  // Pedido ya creado con esa clave de idempotencia (dobles clics y reintentos)
  findByIdempotencyKey(usuarioId, clave, session) {
    return Order.findOne({ user: usuarioId, idempotencyKey: clave }).session(session ?? null).lean();
  }

  findIdsByUser(usuarioId) {
    return Order.find({ user: usuarioId }).select('_id').lean();
  }

  // Pedido solo si pertenece al usuario indicado
  findOneOfUser(orderId, usuarioId) {
    return Order.findOne({ _id: orderId, user: usuarioId }).lean();
  }

  // Listado del panel de admin: estado, email del cliente, orden y paginación
  async findPage(query) {
    const { page, limit, search, sort } = parseListParams(query, ORDER_SORT, 'newest');
    const filter = {
      ...(ORDER_STATUSES.includes(query.status) ? { status: query.status } : {}),
      ...(search ? { user: { $in: await userIdsByEmail(search) } } : {})
    };
    return runPaginatedQuery({
      model: Order,
      filter,
      sort,
      page,
      limit,
      populate: (q) => q.populate('user', 'name email')
    });
  }
}

module.exports = new OrderRepository();
