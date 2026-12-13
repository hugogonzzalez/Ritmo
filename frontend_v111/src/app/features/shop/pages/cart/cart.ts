import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartItemRow } from '../../components/cart-item/cart-item';
import { CartSummary } from '../../components/cart-summary/cart-summary';
import { CartService } from '../../../../core/services/cart.service';
import { AuthStore } from '../../../../core/stores/auth.store';

// Página del carrito del cliente
@Component({
  selector: 'app-cart-page',
  standalone: true,
  imports: [CartItemRow, CartSummary, RouterLink],
  template: `
    <section class="mx-auto max-w-6xl px-6 py-10">
      <div class="mb-8">
        <p class="text-xs font-bold uppercase tracking-widest text-[#0878f9]">Tu compra</p>
        <h1 class="mt-1 text-3xl font-bold text-gray-900">Tu carrito</h1>
        <p class="mt-1 text-sm text-gray-500">Revisa tus entradas antes de continuar.</p>
      </div>

      @if (!auth.isAuthenticated()) {
        <div class="rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
          <p class="text-sm text-gray-600">Para usar el carrito, <a routerLink="/login" class="font-semibold underline">inicia sesión</a>.</p>
        </div>
      } @else if (cart.loading() && cart.cart().items.length === 0) {
        <div class="h-24 animate-pulse rounded-2xl bg-gray-100"></div>
      } @else if (cart.cart().items.length === 0) {
        <div class="rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
          <p class="text-sm text-gray-500">Tu carrito está vacío.</p>
          <a routerLink="/shop/concerts" class="mt-2 inline-block text-sm font-semibold text-[#0878f9]">Ver conciertos</a>
        </div>
      } @else {
        <div class="grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
          <div class="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <div class="flex items-center justify-between">
              <h2 class="text-lg font-bold text-gray-900">Tus entradas</h2>
              <span class="rounded-full bg-[#eaf3ff] px-3 py-1 text-xs font-semibold text-[#1769bd]">
                {{ cart.cart().totalItems }} {{ cart.cart().totalItems === 1 ? 'entrada' : 'entradas' }}
              </span>
            </div>
            <div class="mt-4 divide-y divide-gray-100 border-t border-gray-100">
              @for (item of cart.cart().items; track item._id) {
                <app-cart-item [item]="item" />
              }
            </div>
          </div>

          <app-cart-summary [cart]="cart.cart()" />
        </div>
      }
    </section>
  `
})
export class CartPage {
  protected readonly auth = inject(AuthStore);
  protected readonly cart = inject(CartService);
}
