import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { WishlistService } from '../../../../core/services/wishlist.service';
import { AuthStore } from '../../../../core/stores/auth.store';

// Página de la lista de deseos: tarjetas con foto, corazón relleno para quitar y botón "Ver concierto"
@Component({
  selector: 'app-wishlist-page',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink],
  template: `
    <section class="mx-auto max-w-6xl px-6 py-10">
      <div class="mb-8">
        <p class="text-xs font-bold uppercase tracking-widest text-[#0878f9]">Tu música, tus favoritos</p>
        <h1 class="mt-1 text-3xl font-bold text-gray-900">Mi lista de deseos</h1>
        <p class="mt-1 text-sm text-gray-500">Guarda las entradas que no te quieres perder.</p>
      </div>

      @if (!auth.isAuthenticated()) {
        <div class="rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
          <p class="text-sm text-gray-600">Para ver tu lista de deseos, <a routerLink="/login" class="font-semibold underline">inicia sesión</a>.</p>
        </div>
      } @else if (wishlist.items().length === 0 && wishlist.loading()) {
        <div class="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          @for (fila of [1, 2, 3]; track fila) {
            <div class="h-80 animate-pulse rounded-2xl bg-gray-100"></div>
          }
        </div>
      } @else if (wishlist.items().length === 0) {
        <div class="rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
          <p class="text-sm text-gray-500">Todavía no tienes entradas guardadas. Puedes añadirlas desde la página de cada concierto.</p>
        </div>
      } @else {
        <div class="mb-5 flex items-center justify-between">
          <h2 class="text-lg font-bold text-gray-900">Tus conciertos favoritos</h2>
          <span class="rounded-full bg-[#eaf3ff] px-3 py-1 text-xs font-semibold text-[#1769bd]">{{ wishlist.items().length }} guardados</span>
        </div>

        <div class="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          @for (item of wishlist.items(); track item._id) {
            <article class="flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
              <div class="relative aspect-[16/10] overflow-hidden bg-gray-100">
                @if (item.concertImage) {
                  <img [src]="item.concertImage" [alt]="item.concertTitle" class="absolute inset-0 h-full w-full object-cover" />
                } @else {
                  <div class="absolute inset-0 flex items-center justify-center text-sm text-gray-400">Sin foto</div>
                }
                <button type="button" (click)="quitar(item.variantId)" class="corazon-btn"
                        aria-label="Quitar de la lista de deseos" title="Quitar de la lista de deseos">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">
                    <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" />
                  </svg>
                </button>
              </div>

              <div class="flex flex-1 flex-col gap-1 p-5">
                <h3 class="line-clamp-2 min-h-[3.5rem] text-lg font-bold leading-7 text-gray-900">{{ item.concertTitle }}</h3>
                <p class="text-sm text-gray-500">{{ item.startsAt | date: 'dd/MM/yyyy HH:mm' }}</p>
                <p class="text-sm text-gray-500">{{ item.city }} · {{ item.variantName }}</p>
                <p class="mt-2 pb-4 text-base font-bold text-gray-900">{{ item.price | currency: 'EUR' }}</p>
                <a [routerLink]="['/shop/concerts', item.concertSlug]"
                   class="mt-auto block rounded-xl bg-[#2563eb] py-2.5 text-center text-sm font-semibold text-white no-underline transition hover:bg-[#1d4ed8]">
                  Ver concierto
                </a>
              </div>
            </article>
          }
        </div>
      }
    </section>
  `,
  styles: `
    .corazon-btn { position: absolute; right: 12px; top: 12px; display: flex; width: 36px; height: 36px; align-items: center; justify-content: center; border: 0; border-radius: 999px; background: rgba(15, 23, 42, 0.65); color: #e11d48; cursor: pointer; transition: background-color 0.18s; }
    .corazon-btn:hover { background: rgba(15, 23, 42, 0.85); }
  `
})
export class WishlistPage {
  protected readonly auth = inject(AuthStore);
  protected readonly wishlist = inject(WishlistService);

  async quitar(variantId: string): Promise<void> {
    try {
      await this.wishlist.quitar(variantId);
    } catch {
      // El interceptor de errores ya muestra el aviso
    }
  }
}
