// Estado del pedido (tabla orders): pending, paid, failed o cancelled
export type OrderStatus = 'pending' | 'paid' | 'failed' | 'cancelled';

export const ETIQUETAS_PEDIDO: Record<OrderStatus, string> = {
  pending: 'Pendiente de pago',
  paid: 'Pagado',
  failed: 'Fallido',
  cancelled: 'Cancelado'
};

// Pedido visto desde el admin (GET /api/orders)
export interface AdminOrder {
  orderId: string;
  customerEmail: string | null;
  amount: number;
  status: OrderStatus;
  createdAt: string;
}

// Línea de un pedido con los datos de la sesión (GET /api/checkout/:orderId)
export interface OrderDetailItem {
  variantName: string | null;
  concertTitle: string | null;
  startsAt: string | null;
  city: string | null;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

// Reserva de una línea del pedido
export interface OrderDetailBooking {
  bookingId: string;
  bookingNumber: string;
  status: string;
  quantity: number;
  totalPrice: number;
}

export interface OrderDetail {
  orderId: string;
  orderNumber: string;
  amount: number;
  status: OrderStatus;
  createdAt: string;
  paymentStatus: string | null;
  paymentMethod: string | null;
  bookingExpiresAt: string | null;
  bookings: OrderDetailBooking[];
  items: OrderDetailItem[];
}
