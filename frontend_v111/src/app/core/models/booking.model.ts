// Estado de la reserva (tabla bookings): pending_payment, confirmed, cancelled, completed o expired
export type BookingStatus = 'pending_payment' | 'confirmed' | 'cancelled' | 'completed' | 'expired';

export const ETIQUETAS_RESERVA: Record<BookingStatus, string> = {
  pending_payment: 'Pendiente de pago',
  confirmed: 'Confirmada',
  cancelled: 'Cancelada',
  completed: 'Completada',
  expired: 'Caducada'
};

// Reserva del propio usuario (GET /api/bookings/me): una por sesión comprada
export interface MyBooking {
  bookingId: string;
  bookingNumber: string;
  orderId: string;
  concertTitle: string;
  city: string | null;
  startsAt: string | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  status: BookingStatus;
  expiresAt: string | null;
  createdAt: string;
  paymentStatus: string | null;
  paymentMethod: string | null;
}

// Reserva vista desde el admin (GET /api/bookings)
export interface AdminBooking {
  bookingId: string;
  bookingNumber: string;
  orderId: string | null;
  customerEmail: string | null;
  orderStatus: string | null;
  concertTitle: string;
  quantity: number;
  amount: number;
  status: BookingStatus;
  createdAt: string;
}

// Respuesta de POST /api/checkout
export interface CheckoutResult {
  orderId: string;
  orderNumber: string;
  amount: number;
  status: string;
  expiresAt: string;
}
