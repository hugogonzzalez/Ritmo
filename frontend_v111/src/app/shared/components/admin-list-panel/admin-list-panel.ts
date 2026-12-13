import { Component, computed, input, output, signal } from '@angular/core';
import { AdminDateField, AdminFilterValues, AdminSelectDef } from '../../../core/models/admin-list.model';
import { SearchBar } from '../search-bar/search-bar';
import { PriceRange, PriceRangeFilter } from '../price-range-filter/price-range-filter';

// Un chip muestra un filtro activo. Al pulsar su × se vuelve al valor por defecto (clear).
interface FiltroActivo {
  key: string;
  label: string;
  clear: Partial<AdminFilterValues>;
}

// Panel de filtros reutilizable para las pantallas del admin.
// Barra cerrada (búsqueda, botón Filtros, chips) y panel desplegable con desplegables, fechas y precio.
@Component({
  selector: 'app-admin-list-panel',
  standalone: true,
  imports: [SearchBar, PriceRangeFilter],
  template: `
    <section class="mb-4 rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
      <div class="flex items-center gap-2">
        <app-search-bar class="block flex-1" [compact]="true" [placeholder]="searchPlaceholder()"
                        [value]="values()['search']" (searchChange)="onSearch($event)" />

        <button type="button" (click)="abierto.set(!abierto())" [attr.aria-expanded]="abierto()" class="boton-filtros">
          <svg class="h-4 w-4 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
            <circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="16" cy="18" r="2" />
          </svg>
          Filtros
          @if (chips().length > 0) {
            <span class="rounded-full bg-blue-100 px-1.5 py-px text-[11px] font-bold text-blue-700">{{ chips().length }}</span>
          }
        </button>
      </div>

      <div class="mt-2.5 flex flex-wrap items-center gap-1.5">
        @for (chip of chips(); track chip.key + chip.label) {
          <span class="chip">
            {{ chip.label }}
            <button type="button" (click)="quitar(chip)" [attr.aria-label]="'Quitar filtro ' + chip.label">×</button>
          </span>
        }
        <button type="button" (click)="resetFilters.emit()" [disabled]="!isDirty()" class="limpiar-link ml-auto">
          Limpiar filtros
        </button>
      </div>

      @if (abierto()) {
        <div class="mt-3 space-y-4 border-t border-gray-100 pt-3">
          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            @for (select of selects(); track select.key) {
              <label class="campo">
                <span>{{ select.label }}</span>
                <div class="relative">
                  <select [value]="values()[select.key]" (change)="onSelect(select.key, $event)">
                    @for (option of select.options; track option.value) {
                      <option [value]="option.value">{{ option.label }}</option>
                    }
                  </select>
                  <svg class="flecha" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clip-rule="evenodd" />
                  </svg>
                </div>
              </label>
            }

            @for (field of dateFields(); track field.key) {
              <label class="campo">
                <span>{{ field.label }}</span>
                <input type="date" class="campo-input" [value]="values()[field.key]" (change)="onDate(field.key, $event)" />
              </label>
            }
          </div>

          @if (showPrice()) {
            <app-price-range-filter [compact]="false"
                                    [minPrice]="toNumber(values()['min_price'])"
                                    [maxPrice]="toNumber(values()['max_price'])"
                                    (rangeChange)="onPrice($event)" />
          }
        </div>
      }
    </section>
  `,
  styles: `
    .boton-filtros { display: inline-flex; height: 2.25rem; flex-shrink: 0; align-items: center; gap: 0.4rem; border: 1px solid #e5e7eb; border-radius: 0.6rem; background: #fff; padding: 0 0.75rem; font-size: 0.8rem; font-weight: 600; color: #1f2937; box-shadow: 0 1px 2px rgb(0 0 0 / 0.05); cursor: pointer; }
    .boton-filtros:hover { border-color: #d1d5db; }
    .chip { display: inline-flex; align-items: center; gap: 0.35rem; border-radius: 999px; background: #f1f5f9; padding: 0.2rem 0.4rem 0.2rem 0.7rem; font-size: 0.72rem; font-weight: 500; color: #334155; }
    .chip button { border: 0; background: transparent; padding: 0 0.2rem; font-size: 0.9rem; line-height: 1; color: #64748b; cursor: pointer; }
    .chip button:hover { color: #dc2626; }
    .limpiar-link { border: 0; background: transparent; padding: 0; font-size: 0.72rem; font-weight: 600; color: #2563eb; cursor: pointer; }
    .limpiar-link:hover { text-decoration: underline; }
    .limpiar-link:disabled { color: #94a3b8; cursor: not-allowed; text-decoration: none; }
    .campo { display: flex; flex-direction: column; gap: 0.35rem; }
    .campo > span { color: #64748b; font-size: 0.72rem; font-weight: 600; }
    .campo select, .campo-input { height: 2.5rem; width: 100%; border: 1px solid #e2e8f0; border-radius: 0.7rem; background: #fff; color: #1e293b; font-size: 0.8rem; }
    .campo select { appearance: none; -webkit-appearance: none; padding: 0 2.25rem 0 0.8rem; }
    .campo-input { padding: 0 0.8rem; }
    .campo select:focus, .campo-input:focus { border-color: #2563eb; outline: none; }
    .flecha { position: absolute; right: 0.7rem; top: 50%; width: 1.1rem; height: 1.1rem; transform: translateY(-50%); color: #94a3b8; pointer-events: none; }
  `
})
export class AdminListPanel {
  readonly values = input.required<AdminFilterValues>();
  // Valores por defecto: sirven para saber si hay algo cambiado y para quitar un chip
  readonly defaults = input.required<AdminFilterValues>();
  // Claves que cuentan como filtro (chips y contador). El orden no cuenta.
  readonly countedKeys = input<string[]>([]);
  readonly selects = input<AdminSelectDef[]>([]);
  readonly dateFields = input<AdminDateField[]>([]);
  readonly showPrice = input<boolean>(false);
  readonly searchPlaceholder = input<string>('Buscar…');

  readonly valuesChange = output<Partial<AdminFilterValues>>();
  readonly resetFilters = output<void>();

  readonly abierto = signal(false);

  private differs(key: string): boolean {
    return (this.values()[key] ?? '') !== (this.defaults()[key] ?? '');
  }

  // Filtros activos, uno por chip. Son los mismos que cuenta el contador.
  readonly chips = computed<FiltroActivo[]>(() => {
    const values = this.values();
    const keys = this.countedKeys();
    const resultado: FiltroActivo[] = [];

    if (keys.includes('search') && values['search'] && this.differs('search')) {
      resultado.push({ key: 'search', label: `Buscar: “${values['search']}”`, clear: { search: this.defaults()['search'] ?? '' } });
    }

    for (const select of this.selects()) {
      if (keys.includes(select.key) && this.differs(select.key)) {
        const opcion = select.options.find(o => o.value === values[select.key]);
        resultado.push({
          key: select.key,
          label: `${select.label}: ${opcion?.label ?? values[select.key]}`,
          clear: { [select.key]: this.defaults()[select.key] ?? '' }
        });
      }
    }

    for (const field of this.dateFields()) {
      if (keys.includes(field.key) && values[field.key] && this.differs(field.key)) {
        resultado.push({ key: field.key, label: `${field.label}: ${values[field.key]}`, clear: { [field.key]: '' } });
      }
    }

    if (this.showPrice() && (values['min_price'] || values['max_price'])) {
      resultado.push({
        key: 'price',
        label: `Precio: ${values['min_price'] || '0'} € – ${values['max_price'] || 'máx.'} €`,
        clear: { min_price: '', max_price: '' }
      });
    }

    return resultado;
  });

  // Hay algo distinto de los valores por defecto (incluido el orden), así que el botón de limpiar tiene sentido
  readonly isDirty = computed(() => {
    const values = this.values();
    const defaults = this.defaults();
    return Object.keys(defaults).some(key => (values[key] ?? '') !== (defaults[key] ?? ''));
  });

  quitar(chip: FiltroActivo): void {
    this.valuesChange.emit(chip.clear);
  }

  onSearch(text: string): void {
    this.valuesChange.emit({ search: text });
  }

  onSelect(key: string, event: Event): void {
    this.valuesChange.emit({ [key]: (event.target as HTMLSelectElement).value });
  }

  onDate(key: string, event: Event): void {
    this.valuesChange.emit({ [key]: (event.target as HTMLInputElement).value });
  }

  onPrice(range: PriceRange): void {
    this.valuesChange.emit({
      min_price: range.minPrice === null ? '' : String(range.minPrice),
      max_price: range.maxPrice === null ? '' : String(range.maxPrice)
    });
  }

  toNumber(value: string | undefined): number | null {
    return value ? Number(value) : null;
  }
}
