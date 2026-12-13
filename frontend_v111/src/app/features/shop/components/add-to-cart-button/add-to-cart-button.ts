import { Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MAX_POR_ENTRADA } from '../../../../core/models/cart.model';
import { CartService } from '../../../../core/services/cart.service';
import { AuthStore } from '../../../../core/stores/auth.store';

// Genera una clave única por clic (con respaldo para navegadores sin randomUUID)
const nuevaClave = (): string =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

// Tiempo durante el que los clics seguidos de la misma entrada comparten clave (un solo envío para todos)
const VENTANA_MS = 3000;

// Botón para añadir una entrada al carrito. Sin sesión, lleva al login y vuelve después.
@Component({
  selector: 'app-add-to-cart-button',
  standalone: true,
  host: { class: 'block' },
  template: `
    <button type="button" (click)="anadir()" [disabled]="ocupado() || agotado() || maximoAlcanzado()"
            class="cart-btn inline-flex items-center rounded-lg px-3 py-1.5 transition"
            [class.cart-btn--grande]="grande()">
      {{ etiqueta() }}
    </button>
  `,
  styles: `
    .cart-btn { border: 0; background: #0878f9; color: #fff; font-size: 12px; font-weight: 600; line-height: 1.2; cursor: pointer; }
    .cart-btn:hover:not(:disabled) { background: #0669dc; }
    .cart-btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .cart-btn--grande { display: flex; width: 100%; justify-content: center; padding: 10px 12px; border-radius: 12px; font-size: 14px; }
  `
})
export class AddToCartButton {
  private readonly cart = inject(CartService);
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  readonly variantId = input.required<string>();
  readonly disponible = input.required<number>();
  readonly grande = input(false);

  readonly ocupado = signal(false);
  readonly anadida = signal(false);

  // Clave de idempotencia compartida por los clics rápidos de esta entrada
  private clave: string | null = null;
  private claveCreada = 0;
  private claveVariante: string | null = null;

  // Devuelve la misma clave durante VENTANA_MS desde el primer clic; después crea una nueva
  private claveParaEsteClic(): string {
    const ahora = Date.now();
    const caducada = ahora - this.claveCreada > VENTANA_MS;
    if (!this.clave || caducada || this.claveVariante !== this.variantId()) {
      this.clave = nuevaClave();
      this.claveCreada = ahora;
      this.claveVariante = this.variantId();
    }
    return this.clave;
  }

  readonly enCarrito = computed(() =>
    this.cart.cart().items.find((item) => item.variantId === this.variantId())?.quantity ?? 0
  );
  readonly agotado = computed(() => this.disponible() <= 0);
  readonly maximoAlcanzado = computed(() => this.enCarrito() >= Math.min(MAX_POR_ENTRADA, this.disponible()));

  readonly etiqueta = computed(() => {
    if (this.agotado()) return 'Agotado';
    if (this.ocupado()) return 'Añadiendo…';
    if (this.maximoAlcanzado() && this.enCarrito() > 0) return 'Máximo en el carrito';
    if (this.anadida()) return 'Añadida ✓';
    return 'Añadir al carrito';
  });

  async anadir(): Promise<void> {
    if (!this.auth.isAuthenticated()) {
      await this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }

    this.ocupado.set(true);
    try {
      await this.cart.agregar(this.variantId(), 1, this.claveParaEsteClic());
      this.anadida.set(true);
      setTimeout(() => this.anadida.set(false), 1800);
    } catch {
      // El interceptor de errores muestra el motivo (por ejemplo, que no quedan entradas)
    } finally {
      this.ocupado.set(false);
    }
  }
}
