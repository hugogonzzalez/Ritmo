import { Injectable, inject } from '@angular/core';
import { ApiResponse } from '../models/api.model';
import { ApiService } from './api.service';

// Pagos con Stripe: el backend crea el PaymentIntent y luego confirma el pago que Stripe ha cobrado
@Injectable({ providedIn: 'root' })
export class PaymentService {
  private readonly api = inject(ApiService);

  // Devuelve el client_secret para que Stripe.js pida la tarjeta (un único intento por pedido)
  // alreadyPaid: el cobro ya se hizo antes (la página se cerró); en ese caso solo hay que confirmar
  crearIntent(orderId: string): Promise<ApiResponse<{ client_secret?: string; alreadyPaid?: boolean }>> {
    return this.api.post<ApiResponse<{ client_secret?: string; alreadyPaid?: boolean }>>(`payments/${orderId}/intent`, {});
  }

  // Pide al backend que compruebe con Stripe el cobro y lo registre
  confirmar(orderId: string): Promise<ApiResponse<{ success: boolean; alreadyProcessed: boolean }>> {
    return this.api.post<ApiResponse<{ success: boolean; alreadyProcessed: boolean }>>(`payments/${orderId}/confirm`, {});
  }
}
