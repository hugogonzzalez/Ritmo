import { CurrencyPipe } from '@angular/common';
import { Component, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Cart } from '../../../../core/models/cart.model';
import { AlertService } from '../../../../core/services/alert.service';
import { CartService } from '../../../../core/services/cart.service';
import { CheckoutService } from '../../../../core/services/checkout.service';

// Resumen del pedido: entradas, subtotal, total y botón para finalizar la compra.
// Al finalizar, el pedido se crea y el usuario pasa a la página de pago.
@Component({
  selector: 'app-cart-summary',
  standalone: true,
  imports: [CurrencyPipe],
  host: { class: 'block' },
  template: `
    <aside class="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm lg:sticky lg:top-24">
      <h2 class="text-lg font-bold text-gray-900">Resumen del pedido</h2>

      <dl class="mt-5 space-y-3 text-sm">
        <div class="flex justify-between">
          <dt class="text-gray-600">Entradas</dt>
          <dd class="font-semibold text-gray-900">{{ cart().totalItems }}</dd>
        </div>
        <div class="flex justify-between">
          <dt class="text-gray-600">Subtotal</dt>
          <dd class="font-semibold text-gray-900">{{ cart().total | currency: 'EUR' }}</dd>
        </div>
      </dl>

      <div class="mt-5 flex items-end justify-between border-t border-gray-100 pt-5">
        <span class="text-sm font-semibold text-gray-700">Total</span>
        <strong class="text-3xl font-bold text-gray-900">{{ cart().total | currency: 'EUR' }}</strong>
      </div>

      <button type="button" class="pagar-btn" [disabled]="comprando() || cart().items.length === 0" (click)="finalizarCompra()">
        {{ comprando() ? 'Procesando…' : 'Finalizar compra' }}
      </button>

      <button type="button" (click)="vaciar()" class="vaciar-btn mt-5">Vaciar carrito</button>
    </aside>
  `,
  styles: `
    .pagar-btn { display: block; width: 100%; margin-top: 20px; border: 0; border-radius: 12px; background: #0878f9; padding: 12px; color: #fff; font-size: 14px; font-weight: 700; cursor: pointer; }
    .pagar-btn:disabled { opacity: 0.6; cursor: default; }
    .vaciar-btn { display: block; width: 100%; border: 0; background: transparent; padding: 0; color: #dc2626; font-size: 12px; font-weight: 600; text-align: center; cursor: pointer; }
    .vaciar-btn:hover { text-decoration: underline; }
  `
})
export class CartSummary {
  private readonly cartService = inject(CartService);
  private readonly checkout = inject(CheckoutService);
  private readonly alerts = inject(AlertService);
  private readonly router = inject(Router);

  readonly cart = input.required<Cart>();
  readonly comprando = signal(false);

  async vaciar(): Promise<void> {
    const confirmacion = await this.alerts.confirm('¿Vaciar el carrito?', 'Se quitarán todas las entradas.', 'Vaciar');
    if (!confirmacion.isConfirmed) return;

    try {
      await this.cartService.vaciar();
    } catch {
      // El interceptor de errores ya avisa
    }
  }

  async finalizarCompra(): Promise<void> {
    if (this.comprando()) return;

    const confirmacion = await this.alerts.confirm('¿Finalizar la compra?', 'Se creará tu pedido y tendrás 15 minutos para pagarlo.', 'Continuar');
    if (!confirmacion.isConfirmed) return;

    this.comprando.set(true);
    try {
      const respuesta = await this.checkout.pagar();
      this.checkout.completeCheckout();
      // El carrito ya está vacío en el backend: se recarga para que la cabecera lo refleje
      await this.cartService.cargar();
      await this.router.navigate(['/shop/checkout', respuesta.data.orderId]);
    } catch {
      // El interceptor de errores ya avisa. La clave se conserva en sessionStorage para reintentar sin duplicar.
    } finally {
      this.comprando.set(false);
    }
  }
}
