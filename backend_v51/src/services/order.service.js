const orderRepository = require('../repositories/order.repository');

// Listado de pedidos para el dashboard del admin
const listarParaAdmin = async (query = {}) => {
  const resultado = await orderRepository.findPage(query);
  return {
    data: resultado.data.map((pedido) => ({
      orderId: pedido._id,
      customerEmail: pedido.user?.email ?? null,
      amount: pedido.amount,
      status: pedido.status,
      createdAt: pedido.createdAt
    })),
    pagination: resultado.pagination
  };
};

module.exports = { listarParaAdmin };
