import { Component, computed, input, output } from '@angular/core';
import { ShopPagination } from '../../../core/models/shop.model';

// Paginación compartida (tienda y admin). Compacta: flechas pequeñas, páginas de 32 px y recuento discreto debajo.
@Component({
  selector: 'app-pagination',
  standalone: true,
  template: `
    @if (pagination().totalPages > 1) {
      <div class="flex flex-col items-center gap-2 rounded-xl bg-slate-50 px-3 py-3">
        <nav aria-label="Paginación" class="flex items-center justify-center gap-1">
          <button type="button" [disabled]="pagination().page <= 1" (click)="pageChange.emit(pagination().page - 1)"
                  class="mr-1 inline-flex h-8 items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 text-xs font-medium text-gray-700 shadow-sm transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white">
            <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M15 18l-6-6 6-6" />
            </svg>
            Anterior
          </button>

          @for (page of pages(); track $index) {
            @if (page === -1) {
              <span class="w-6 text-center text-xs text-gray-400" aria-hidden="true">…</span>
            } @else {
              <button type="button" (click)="pageChange.emit(page)" [class]="pageClass(page)"
                      [attr.aria-current]="page === pagination().page ? 'page' : null"
                      [attr.aria-label]="'Página ' + page">{{ page }}</button>
            }
          }

          <button type="button" [disabled]="pagination().page >= pagination().totalPages" (click)="pageChange.emit(pagination().page + 1)"
                  class="ml-1 inline-flex h-8 items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 text-xs font-medium text-gray-700 shadow-sm transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white">
            Siguiente
            <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9 18l6-6-6-6" />
            </svg>
          </button>
        </nav>

        <p class="text-center text-[11px] text-gray-500">
          Mostrando <span class="font-semibold text-gray-800">{{ rangeStart() }}–{{ rangeEnd() }}</span>
          de <span class="font-semibold text-gray-800">{{ pagination().total }}</span> {{ itemsLabel() }}
        </p>
      </div>
    }
  `
})
export class Pagination {
  readonly pagination = input.required<ShopPagination>();
  // Nombre de lo que se pagina, para el texto "Mostrando 1–10 de 57 conciertos"
  readonly itemsLabel = input<string>('resultados');
  readonly pageChange = output<number>();

  // Números de página con puntos suspensivos (-1) cuando hay muchas
  readonly pages = computed(() => {
    const { page, totalPages } = this.pagination();
    const range: number[] = [];
    const delta = 1;

    for (let i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || (i >= page - delta && i <= page + delta)) {
        range.push(i);
      } else if (range[range.length - 1] !== -1) {
        range.push(-1);
      }
    }
    return range;
  });

  readonly rangeStart = computed(() => {
    const { page, limit, total } = this.pagination();
    return total === 0 ? 0 : (page - 1) * limit + 1;
  });

  readonly rangeEnd = computed(() => {
    const { page, limit, total } = this.pagination();
    return Math.min(page * limit, total);
  });

  pageClass(page: number): string {
    const base = 'inline-flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-semibold transition outline-none focus-visible:ring-2 focus-visible:ring-blue-300';
    return page === this.pagination().page
      ? `${base} border-blue-600 bg-blue-600 text-white shadow-sm`
      : `${base} border-gray-200 bg-white text-gray-700 shadow-sm hover:bg-gray-50`;
  }
}
