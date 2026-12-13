import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { ShopArtist, ShopCategory, ShopFilters, ShopSort, ShopVenue } from '../../../../core/models/shop.model';
import { ShopService } from '../../../../core/services/shop.service';
import { PriceRange } from '../../../../shared/components/price-range-filter/price-range-filter';
import { SearchBar } from '../../../../shared/components/search-bar/search-bar';

// Límites del precio mientras llega el rango real (o si la petición falla)
const FALLBACK_BOUNDS = { min: 0, max: 200 };

// Barra de filtros de la tienda: búsqueda, botón "Filtros", chips con la selección y panel desplegable
@Component({
  selector: 'app-shop-filters-bar',
  standalone: true,
  imports: [SearchBar],
  template: `
    <section class="mb-8 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
      <div class="flex items-center gap-3">
        <app-search-bar class="block flex-1" [value]="filters().search" (searchChange)="searchChange.emit($event)" />

        <button type="button" (click)="abierto.set(!abierto())" [attr.aria-expanded]="abierto()"
                class="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 text-sm font-semibold text-gray-800 shadow-sm transition hover:border-gray-300">
          <svg class="h-5 w-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
            <circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="16" cy="18" r="2" />
          </svg>
          Filtros
          @if (activeCount() > 0) {
            <span class="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-700">{{ activeCount() }}</span>
          }
        </button>
      </div>

      <!-- Chips: muestran la selección actual. Al pulsar uno se abre el panel para cambiarla -->
      <div class="mt-4 flex flex-wrap gap-2">
        <button type="button" (click)="abierto.set(true)" class="chip">{{ etiquetaCategoria() }}</button>
        <button type="button" (click)="abierto.set(true)" class="chip">{{ etiquetaArtista() }}</button>
        <button type="button" (click)="abierto.set(true)" class="chip">{{ etiquetaSala() }}</button>
        <button type="button" (click)="abierto.set(true)" class="chip">{{ etiquetaPrecio() }}</button>
      </div>

      <div class="mt-4 flex items-center justify-between gap-3">
        <p class="text-sm text-gray-500">{{ total() }} {{ total() === 1 ? 'concierto encontrado' : 'conciertos encontrados' }}</p>
        <button type="button" (click)="filtersReset.emit()" [disabled]="!hasActiveFilters()" class="limpiar-link">Limpiar filtros</button>
      </div>

      @if (abierto()) {
        <div class="mt-5 border-t border-gray-100 pt-5">
          <div class="grid gap-4 sm:grid-cols-2">
            <label class="campo">
              <span>Categoría</span>
              <div class="relative">
                <select [value]="filters().categorySlug ?? ''" (change)="cambiarSelect('categorySlug', $event)">
                  <option value="">Todas</option>
                  @for (category of categories(); track category._id) {
                    <option [value]="category.slug">{{ category.name }}</option>
                  }
                </select>
                <svg class="flecha" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clip-rule="evenodd" /></svg>
              </div>
            </label>

            <label class="campo">
              <span>Artista</span>
              <div class="relative">
                <select [value]="filters().artistSlug ?? ''" (change)="cambiarSelect('artistSlug', $event)">
                  <option value="">Todos</option>
                  @for (artist of artists(); track artist._id) {
                    <option [value]="artist.slug">{{ artist.name }}</option>
                  }
                </select>
                <svg class="flecha" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clip-rule="evenodd" /></svg>
              </div>
            </label>

            <label class="campo">
              <span>Sala</span>
              <div class="relative">
                <select [value]="filters().venueSlug ?? ''" (change)="cambiarSelect('venueSlug', $event)">
                  <option value="">Todas las salas</option>
                  @for (venue of venues(); track venue._id) {
                    <option [value]="venue.slug">{{ venue.name }} ({{ venue.city }})</option>
                  }
                </select>
                <svg class="flecha" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clip-rule="evenodd" /></svg>
              </div>
            </label>

            <label class="campo">
              <span>Ordenar por</span>
              <div class="relative">
                <select [value]="filters().sort" (change)="cambiarOrden($event)">
                  <option value="default">Más relevantes</option>
                  <option value="date_asc">Fecha más cercana</option>
                  <option value="price_asc">Precio: menor a mayor</option>
                  <option value="price_desc">Precio: mayor a menor</option>
                  <option value="title_asc">Nombre: de la A a la Z</option>
                </select>
                <svg class="flecha" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clip-rule="evenodd" /></svg>
              </div>
            </label>
          </div>

          <div class="mt-6 border-t border-gray-100 pt-5">
            <div class="flex items-center justify-between">
              <h3 class="text-sm font-bold text-gray-900">Precio</h3>
              <span class="text-sm font-semibold text-blue-600">{{ lo() }} € – {{ hi() }} €</span>
            </div>
            <div class="slider mt-4">
              <div class="pista"></div>
              <div class="rango" [style.left.%]="porcentaje(lo())" [style.right.%]="100 - porcentaje(hi())"></div>
              <input type="range" [min]="bounds().min" [max]="bounds().max" step="1" [value]="lo()"
                     (input)="onLo($event)" (change)="soltarPrecio()" aria-label="Precio mínimo" />
              <input type="range" [min]="bounds().min" [max]="bounds().max" step="1" [value]="hi()"
                     (input)="onHi($event)" (change)="soltarPrecio()" aria-label="Precio máximo" />
            </div>
            <div class="mt-2 flex justify-between text-xs text-gray-500">
              <span>{{ bounds().min }} €</span>
              <span>{{ bounds().max }} €</span>
            </div>
          </div>

        </div>
      }
    </section>
  `,
  styles: `
    .chip { border: 0; border-radius: 999px; background: #f1f5f9; padding: 8px 16px; color: #475569; font-size: 13px; font-weight: 500; cursor: pointer; transition: background-color 0.15s; }
    .chip:hover { background: #e2e8f0; }
    .limpiar-link { border: 0; background: transparent; padding: 0; color: #2563eb; font-size: 13px; font-weight: 600; cursor: pointer; }
    .limpiar-link:hover { text-decoration: underline; }
    .limpiar-link:disabled { color: #94a3b8; cursor: not-allowed; text-decoration: none; }
    .campo { display: flex; flex-direction: column; gap: 6px; }
    .campo > span { color: #64748b; font-size: 12px; font-weight: 600; }
    .campo select { height: 44px; width: 100%; appearance: none; border: 1px solid #e2e8f0; border-radius: 12px; background: #fff; padding: 0 40px 0 14px; color: #1e293b; font-size: 14px; }
    .campo select:focus { border-color: #2563eb; outline: none; }
    .flecha { position: absolute; right: 12px; top: 50%; width: 18px; height: 18px; transform: translateY(-50%); color: #94a3b8; pointer-events: none; }
    .slider { position: relative; height: 24px; }
    .slider .pista { position: absolute; left: 0; right: 0; top: 50%; height: 6px; transform: translateY(-50%); border-radius: 999px; background: #e2e8f0; }
    .slider .rango { position: absolute; top: 50%; height: 6px; transform: translateY(-50%); border-radius: 999px; background: #2563eb; }
    .slider input[type=range] { position: absolute; left: 0; top: 0; width: 100%; height: 24px; margin: 0; background: none; pointer-events: none; appearance: none; -webkit-appearance: none; }
    .slider input[type=range]::-webkit-slider-runnable-track { background: transparent; }
    .slider input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; pointer-events: auto; width: 18px; height: 18px; border-radius: 50%; border: 2px solid #2563eb; background: #fff; cursor: pointer; }
    .slider input[type=range]::-moz-range-thumb { pointer-events: auto; width: 14px; height: 14px; border-radius: 50%; border: 2px solid #2563eb; background: #fff; cursor: pointer; }
  `
})
export class ShopFiltersBar implements OnInit {
  private readonly shopService = inject(ShopService);

  readonly filters = input.required<ShopFilters>();
  readonly categories = input<ShopCategory[]>([]);
  readonly artists = input<ShopArtist[]>([]);
  readonly venues = input<ShopVenue[]>([]);
  readonly total = input(0);
  readonly activeCount = input(0);
  readonly hasActiveFilters = input(false);

  readonly searchChange = output<string>();
  readonly filterChange = output<Partial<ShopFilters>>();
  readonly priceChange = output<PriceRange>();
  readonly filtersReset = output<void>();

  readonly abierto = signal(false);
  readonly bounds = signal(FALLBACK_BOUNDS);

  // Posición del deslizador mientras el usuario lo arrastra; null = la del filtro guardado
  private readonly arrastre = signal<{ lo: number; hi: number } | null>(null);
  readonly lo = computed(() => this.arrastre()?.lo ?? this.filters().minPrice ?? this.bounds().min);
  readonly hi = computed(() => this.arrastre()?.hi ?? this.filters().maxPrice ?? this.bounds().max);

  readonly etiquetaCategoria = computed(() =>
    this.nombre(this.categories(), this.filters().categorySlug, 'Todas las categorías'));
  readonly etiquetaArtista = computed(() =>
    this.nombre(this.artists(), this.filters().artistSlug, 'Todos los artistas'));
  readonly etiquetaSala = computed(() =>
    this.nombre(this.venues(), this.filters().venueSlug, 'Todas las salas'));
  readonly etiquetaPrecio = computed(() => {
    const f = this.filters();
    if (f.minPrice === null && f.maxPrice === null) return 'Todos los precios';
    return this.lo() + ' € – ' + this.hi() + ' €';
  });

  async ngOnInit(): Promise<void> {
    try {
      const respuesta = await this.shopService.getPriceRange();
      if (respuesta.data) {
        this.bounds.set({ min: Math.floor(respuesta.data.min), max: Math.ceil(respuesta.data.max) });
      }
    } catch {
      // Si falla, se usan los límites por defecto
    }
  }

  cambiarSelect(campo: 'categorySlug' | 'artistSlug' | 'venueSlug', evento: Event): void {
    const valor = (evento.target as HTMLSelectElement).value;
    this.filterChange.emit({ [campo]: valor || null, page: 1 } as Partial<ShopFilters>);
  }

  cambiarOrden(evento: Event): void {
    this.filterChange.emit({ sort: (evento.target as HTMLSelectElement).value as ShopSort, page: 1 });
  }

  porcentaje(valor: number): number {
    const { min, max } = this.bounds();
    return max > min ? ((valor - min) / (max - min)) * 100 : 0;
  }

  onLo(evento: Event): void {
    const valor = Number((evento.target as HTMLInputElement).value);
    this.arrastre.set({ lo: Math.min(valor, this.hi()), hi: this.hi() });
  }

  onHi(evento: Event): void {
    const valor = Number((evento.target as HTMLInputElement).value);
    this.arrastre.set({ lo: this.lo(), hi: Math.max(valor, this.lo()) });
  }

  // Al soltar el deslizador se aplica el filtro (no mientras se arrastra, para no recargar a cada paso)
  soltarPrecio(): void {
    const actual = this.arrastre();
    if (!actual) return;
    this.arrastre.set(null);
    const { min, max } = this.bounds();
    this.priceChange.emit({
      minPrice: actual.lo <= min ? null : actual.lo,
      maxPrice: actual.hi >= max ? null : actual.hi
    });
  }

  private nombre(lista: { slug: string; name: string }[], slug: string | null, defecto: string): string {
    if (!slug) return defecto;
    return lista.find((item) => item.slug === slug)?.name ?? defecto;
  }
}
