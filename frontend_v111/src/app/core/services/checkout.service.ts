import { Injectable, inject } from '@angular/core';
import { ApiResponse } from '../models/api.model';
import { AdminBooking, CheckoutResult, MyBooking } from '../models/booking.model';
import { OrderDetail } from '../models/order.model';
import { PagedResponse } from '../models/paged.model';
import { ApiService } from './api.service';

// Checkout (carrito → pedido → pago → reserva) y listados de reservas
@Injectable({ providedIn: 'root' })
export class CheckoutService {
  private readonly api = inject(ApiService);
  private readonly idempotencyStorageKey = 'checkout-idempotency-key';

  // La clave se guarda en sessionStorage: si la página se recarga, el reintento usa la misma y no duplica el pedido
  pagar(): Promise<ApiResponse<CheckoutResult>> {
    return this.api.post<ApiResponse<CheckoutResult>>('checkout', {}, { 'Idempotency-Key': this.getIdempotencyKey() });
  }

  // Se llama cuando el pedido se ha creado: la siguiente compra usará una clave nueva
  completeCheckout(): void {
    sessionStorage.removeItem(this.idempotencyStorageKey);
  }

  private getIdempotencyKey(): string {
    let clave = sessionStorage.getItem(this.idempotencyStorageKey);
    if (!clave) {
      clave = crypto.randomUUID();
      sessionStorage.setItem(this.idempotencyStorageKey, clave);
    }
    return clave;
  }

  // Detalle de un pedido del usuario (sesiones, reservas y estado del pago)
  obtenerPedido(orderId: string): Promise<ApiResponse<OrderDetail>> {
    return this.api.get<ApiResponse<OrderDetail>>(`checkout/${orderId}`);
  }

  // Confirma el pago de prueba (sustituto del webhook de Stripe; solo fuera de producción)
  simularPago(orderId: string): Promise<ApiResponse<{ orderId: string; alreadyProcessed: boolean }>> {
    return this.api.post<ApiResponse<{ orderId: string; alreadyProcessed: boolean }>>(`checkout/${orderId}/simulate-payment`, {});
  }

  misReservas(): Promise<ApiResponse<MyBooking[]>> {
    return this.api.get<ApiResponse<MyBooking[]>>('bookings/me');
  }

  // Contenido de una reserva del usuario (el pedido al que pertenece)
  detalleReserva(bookingId: string): Promise<ApiResponse<OrderDetail>> {
    return this.api.get<ApiResponse<OrderDetail>>(`bookings/me/${bookingId}`);
  }

  // Listado paginado de reservas para el admin
  todasLasReservas(params: Record<string, string>): Promise<PagedResponse<AdminBooking>> {
    return this.api.get<PagedResponse<AdminBooking>>('bookings', params);
  }
}
