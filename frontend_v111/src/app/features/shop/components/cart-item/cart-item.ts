import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MAX_POR_ENTRADA, CartItem } from '../../../../core/models/cart.model';
import { CartService } from '../../../../core/services/cart.service';

// Una línea del carrito: foto, concierto, cantidad, subtotal y botón para quitarla
@Component({
  selector: 'app-cart-item',
  standalone: true,
  host: { class: 'block' },
  imports: [CurrencyPipe, DatePipe, RouterLink],
  template: `
    <article class="flex flex-wrap items-center gap-4 py-5">
      <a [routerLink]="['/shop/concerts', item().concertSlug]" class="flex min-w-0 flex-1 items-center gap-4 text-gray-900 no-underline">
        @if (item().concertImage) {
          <img [src]="item().concertImage" [alt]="item().concertTitle" class="h-20 w-28 shrink-0 rounded-xl object-cover" />
        } @else {
          <span class="flex h-20 w-28 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-xs text-gray-400">Sin foto</span>
        }
        <div class="min-w-0">
          <p class="truncate font-semibold text-gray-900">{{ item().concertTitle }}</p>
          <p class="text-sm text-gray-600">{{ item().variantName }} · {{ item().unitPrice | currency: 'EUR' }} · {{ item().city }}</p>
          <p class="text-xs text-gray-400">{{ item().startsAt | date: 'dd/MM/yyyy HH:mm' }}</p>
        </div>
      </a>

      <div class="flex items-center gap-2">
        <button type="button" class="qty-btn" (click)="cambiar(item().quantity - 1)" [disabled]="item().quantity <= 1 || ocupado()" aria-label="Quitar una">−</button>
        <span class="w-8 text-center text-sm font-semibold text-gray-900">{{ item().quantity }}</span>
        <button type="button" class="qty-btn" (click)="cambiar(item().quantity + 1)" [disabled]="!puedeSubir() || ocupado()" aria-label="Añadir una">+</button>
      </div>

      <div class="w-28 text-right">
        <p class="font-semibold text-gray-900">{{ item().subtotal | currency: 'EUR' }}</p>
      </div>

      <button type="button" class="quitar-btn" (click)="quitar()" [disabled]="ocupado()">Quitar</button>
    </article>
  `,
  styles: `
    .qty-btn { width: 30px; height: 30px; border: 1px solid #d1d5db; border-radius: 8px; background: #fff; color: #374151; font-size: 14px; font-weight: 600; cursor: pointer; }
    .qty-btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .quitar-btn { border: 0; background: transparent; padding: 0; color: #dc2626; font-size: 12px; font-weight: 600; cursor: pointer; }
    .quitar-btn:hover { text-decoration: underline; }
  `
})
export class CartItemRow {
  private readonly cart = inject(CartService);

  readonly item = input.required<CartItem>();
  readonly ocupado = signal(false);

  // Solo se sube si hay entradas disponibles y no se pasa del máximo por tipo
  readonly puedeSubir = computed(() => {
    const actual = this.item();
    return actual.quantity < MAX_POR_ENTRADA && actual.quantity + 1 <= actual.available;
  });

  async cambiar(cantidad: number): Promise<void> {
    this.ocupado.set(true);
    try {
      await this.cart.actualizar(this.item()._id, cantidad);
    } catch {
      // El interceptor de errores ya muestra el motivo (por ejemplo, falta de entradas)
    } finally {
      this.ocupado.set(false);
    }
  }

  async quitar(): Promise<void> {
    this.ocupado.set(true);
    try {
      await this.cart.quitar(this.item()._id);
    } catch {
      // El interceptor de errores ya avisa
    } finally {
      this.ocupado.set(false);
    }
  }
}
