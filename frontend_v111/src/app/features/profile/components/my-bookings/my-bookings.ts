import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ETIQUETAS_RESERVA, MyBooking } from '../../../../core/models/booking.model';
import { OrderDetail } from '../../../../core/models/order.model';
import { getApiErrorMessage } from '../../../../core/services/api-error.util';
import { CheckoutService } from '../../../../core/services/checkout.service';

const ETIQUETAS_PAGO: Record<string, string> = {
  pending: 'Pendiente',
  processing: 'Procesando',
  completed: 'Cobrado',
  paid: 'Cobrado',
  failed: 'Fallido',
  refunded: 'Devuelto'
};

// Reservas del usuario. Al pulsar una se ve su contenido. Se usa en el perfil de la tienda y en Mi perfil.
@Component({
  selector: 'app-my-bookings',
  standalone: true,
  imports: [CurrencyPipe, DatePipe],
  template: `
    <section class="bookings">
      <h3>Mis reservas</h3>

      @if (loading()) {
        <p class="muted">Cargando tus reservas…</p>
      } @else if (error()) {
        <p class="error">{{ error() }}</p>
      } @else if (reservas().length === 0) {
        <p class="muted">Todavía no tienes reservas.</p>
      } @else {
        <ul>
          @for (reserva of reservas(); track reserva.bookingId) {
            <li [class.abierta]="abierta() === reserva.bookingId">
              <button type="button" class="cabecera" [attr.aria-expanded]="abierta() === reserva.bookingId" (click)="alternar(reserva.bookingId)">
                <span class="fecha">{{ reserva.createdAt | date: 'dd/MM/yyyy HH:mm' }}</span>
                <span class="entradas">{{ reserva.concertTitle }} · {{ reserva.quantity }} {{ reserva.quantity === 1 ? 'entrada' : 'entradas' }}</span>
                <strong>{{ reserva.totalPrice | currency: 'EUR' }}</strong>
                <span class="estado">{{ etiqueta(reserva.status) }}</span>
                <span class="flecha" aria-hidden="true">{{ abierta() === reserva.bookingId ? '▲' : '▼' }}</span>
              </button>

              @if (abierta() === reserva.bookingId) {
                <div class="detalle">
                  @if (cargandoDetalle()) {
                    <p class="muted">Cargando detalle…</p>
                  } @else {
                    @if (errorDetalle()) {
                      <p class="error">{{ errorDetalle() }}</p>
                    }
                    @if (detalle(); as d) {
                      @for (item of d.items; track $index) {
                        <div class="linea">
                          <div>
                            <strong>{{ item.concertTitle ?? 'Concierto' }}</strong>
                            <small>{{ item.variantName ?? '' }} · {{ item.city ?? '' }} · {{ item.startsAt | date: 'dd/MM/yyyy HH:mm' }}</small>
                          </div>
                          <span>{{ item.quantity }} x {{ item.unitPrice | currency: 'EUR' }}</span>
                        </div>
                      }
                      @if (d.status === 'pending' && d.bookingExpiresAt) {
                        <p class="muted">Pagar antes de {{ d.bookingExpiresAt | date: 'dd/MM/yyyy HH:mm' }}, si no se caduca.</p>
                      }
                      <div class="pago">
                        <span>Pago: Tarjeta (Stripe) · {{ etiquetaPago(d.paymentStatus) }}</span>
                        @if (d.status === 'pending') {
                          <button type="button" class="pagar-ahora" (click)="irAPagar(d.orderId)">Pagar ahora</button>
                        }
                      </div>
                    }
                  }
                </div>
              }
            </li>
          }
        </ul>
      }
    </section>
  `,
  styles: `
    .bookings { margin-top: 20px; border-top: 1px solid #e2e8f0; padding-top: 16px; font-family: 'DM Sans', sans-serif; color: #0f172a; }
    .bookings h3 { margin: 0 0 10px; font: 700 15px 'DM Sans', sans-serif; }
    .bookings ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
    .bookings li { border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden; }
    .bookings li.abierta { border-color: #0878f9; }
    .cabecera { display: grid; grid-template-columns: 1fr auto auto auto auto; gap: 12px; align-items: center; width: 100%; border: 0; background: #fff; padding: 10px 12px; font-size: 13px; text-align: left; cursor: pointer; font-family: inherit; color: inherit; }
    .cabecera:hover { background: #f8fafc; }
    .entradas { color: #64748b; }
    .estado { color: #1769bd; font-weight: 600; }
    .flecha { color: #94a3b8; font-size: 10px; }
    .detalle { border-top: 1px solid #e2e8f0; padding: 10px 12px; background: #fafcff; }
    .linea { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid #eef2f7; font-size: 13px; }
    .linea small { display: block; color: #64748b; margin-top: 2px; }
    .pago { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-top: 10px; font-size: 12px; color: #334155; }
    .pagar-ahora { border: 0; border-radius: 8px; background: #0878f9; color: #fff; padding: 7px 12px; font-size: 12px; font-weight: 700; cursor: pointer; font-family: inherit; }
    .muted { color: #64748b; font-size: 13px; }
    .error { color: #c43f43; font-size: 13px; }
  `
})
export class MyBookings implements OnInit {
  private readonly checkout = inject(CheckoutService);
  private readonly router = inject(Router);

  readonly reservas = signal<MyBooking[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly abierta = signal<string | null>(null);
  readonly detalle = signal<OrderDetail | null>(null);
  readonly cargandoDetalle = signal(false);
  readonly errorDetalle = signal<string | null>(null);

  ngOnInit(): void {
    void this.cargar();
  }

  async cargar(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const respuesta = await this.checkout.misReservas();
      this.reservas.set(respuesta.data);
    } catch (error) {
      this.error.set(getApiErrorMessage(error, 'No se han podido cargar tus reservas.'));
    } finally {
      this.loading.set(false);
    }
  }

  // Abre o cierra una reserva y carga su contenido la primera vez
  async alternar(bookingId: string): Promise<void> {
    if (this.abierta() === bookingId) {
      this.abierta.set(null);
      return;
    }

    this.abierta.set(bookingId);
    this.detalle.set(null);
    this.errorDetalle.set(null);
    this.cargandoDetalle.set(true);
    try {
      const respuesta = await this.checkout.detalleReserva(bookingId);
      if (this.abierta() === bookingId) this.detalle.set(respuesta.data);
    } catch (error) {
      this.errorDetalle.set(getApiErrorMessage(error, 'No se ha podido cargar el detalle.'));
    } finally {
      this.cargandoDetalle.set(false);
    }
  }

  irAPagar(orderId: string): void {
    void this.router.navigate(['/shop/checkout', orderId]);
  }

  etiqueta(estado: string): string {
    return ETIQUETAS_RESERVA[estado as keyof typeof ETIQUETAS_RESERVA] ?? estado;
  }

  etiquetaPago(estado: string | null): string {
    return estado ? (ETIQUETAS_PAGO[estado] ?? estado) : '';
  }

}
