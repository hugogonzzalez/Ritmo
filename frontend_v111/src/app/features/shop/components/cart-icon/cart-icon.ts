import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { CartService } from '../../../../core/services/cart.service';

// Icono del carrito para la cabecera, con el número total de entradas
@Component({
  selector: 'app-cart-icon',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <a routerLink="/shop/cart" routerLinkActive="is-current" class="cart-link" aria-label="Carrito" [title]="'Carrito (' + cart.totalItems() + ')'">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="9" cy="21" r="1" />
        <circle cx="20" cy="21" r="1" />
        <path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6" />
      </svg>
      @if (cart.totalItems() > 0) {
        <span class="cart-badge">{{ cart.totalItems() }}</span>
      }
    </a>
  `,
  styles: `
    .cart-link { position: relative; display: inline-flex; align-items: center; border-radius: 10px; padding: 8px; color: #abb5c6; text-decoration: none; transition: background-color 0.18s, color 0.18s; }
    .cart-link:hover, .cart-link.is-current { color: #fff; background: #202c3e; }
    .cart-badge { position: absolute; right: -4px; top: -4px; display: flex; min-width: 16px; height: 16px; align-items: center; justify-content: center; border-radius: 999px; background: #e11d48; padding: 0 4px; color: #fff; font-size: 10px; font-weight: 700; line-height: 1; }
  `
})
export class CartIcon {
  protected readonly cart = inject(CartService);
}
