import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { AdminBooking } from '../../../../core/models/booking.model';
import { AdminFilterValues, AdminSelectDef, toQueryParams } from '../../../../core/models/admin-list.model';
import { ShopPagination } from '../../../../core/models/shop.model';
import { getApiErrorMessage } from '../../../../core/services/api-error.util';
import { CheckoutService } from '../../../../core/services/checkout.service';
import { AdminListPanel } from '../../../../shared/components/admin-list-panel/admin-list-panel';
import { ErrorState } from '../../../../shared/components/error-state/error-state';
import { Pagination } from '../../../../shared/components/pagination/pagination';
import { SkeletonLoader } from '../../../../shared/components/skeleton-loader/skeleton-loader';

const ETIQUETAS_PEDIDO: Record<string, string> = {
  pending: 'Pendiente de pago',
  paid: 'Pagado',
  cancelled: 'Cancelado',
  failed: 'Fallido'
};

const ETIQUETAS_RESERVA: Record<string, string> = {
  pending_payment: 'Pendiente de pago',
  confirmed: 'Confirmada',
  cancelled: 'Cancelada',
  expired: 'Caducada'
};

// Control de pedidos: reservas con filtros y paginación
@Component({
  selector: 'app-bookings-admin',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, AdminListPanel, Pagination, ErrorState, SkeletonLoader],
  template: `
    <section class="admin-content">
      <div class="admin-page-heading">
        <div>
          <p class="eyebrow">CONTROL DE PEDIDOS</p>
          <h1>Reservas</h1>
          <p class="heading-copy">Reservas creadas desde el checkout.</p>
        </div>
      </div>

      <app-admin-list-panel
        [values]="values()"
        [defaults]="defaults"
        [countedKeys]="countedKeys"
        [selects]="selects()"
        searchPlaceholder="Buscar por email del cliente…"
        (valuesChange)="onValuesChange($event)"
        (resetFilters)="onResetFilters()"
      />

      <section class="table-panel">
        @if (error()) { <app-error-state [message]="error() ?? ''" (retry)="load()" /> }

        @if (loading()) {
          <div class="skeleton-rows"><app-skeleton-loader [count]="5" /></div>
        } @else if (reservas().length === 0 && !error()) {
          <div class="table-empty"><strong>No hay reservas con estos filtros</strong><p>Prueba a cambiar o limpiar los filtros.</p></div>
        } @else if (reservas().length > 0) {
          <div class="table-scroll">
            <table class="venue-table">
              <thead>
                <tr><th>Fecha</th><th>Cliente</th><th>Pedido</th><th>Importe</th><th>Reserva</th></tr>
              </thead>
              <tbody>
                @for (reserva of reservas(); track reserva.bookingId) {
                  <tr>
                    <td>{{ reserva.createdAt | date: 'dd/MM/yyyy HH:mm' }}</td>
                    <td>{{ reserva.customerEmail ?? '—' }}</td>
                    <td><span [class]="'pill ' + claseEstado(reserva.orderStatus)">{{ etiquetaPedido(reserva.orderStatus) }}</span></td>
                    <td>{{ reserva.amount | currency: 'EUR' }}</td>
                    <td><span [class]="'pill ' + claseEstado(reserva.status)">{{ etiquetaReserva(reserva.status) }}</span></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <div class="table-foot">{{ pagination()?.total ?? 0 }} reservas</div>
        }
      </section>

      @if (pagination() && reservas().length > 0) {
        <div class="mt-6">
          <app-pagination itemsLabel="reservas" [pagination]="pagination()!" (pageChange)="onPageChange($event)" />
        </div>
      }
    </section>
  `,
  styles: [`.admin-content{max-width:1200px;margin:auto;padding:31px 36px 48px;font-family:'DM Sans',sans-serif;color:#0f172a}.admin-page-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:21px}.eyebrow{margin:0 0 7px;color:#0878f9;font-size:10px;font-weight:800;letter-spacing:1.5px}.admin-page-heading h1{margin:0;font:700 29px 'Space Grotesk',sans-serif;letter-spacing:-1px}.heading-copy{margin:6px 0 0;color:#758093;font-size:13px}.table-panel{margin-top:16px;border:1px solid #e5e9ef;border-radius:14px;background:#fff;overflow:hidden;box-shadow:0 3px 10px #18223206}.table-scroll{overflow:auto}.venue-table{width:100%;min-width:760px;border-collapse:collapse;text-align:left}.venue-table th{height:41px;background:#f8fafc;color:#748094;font-size:10px;font-weight:700;white-space:nowrap}.venue-table th,.venue-table td{padding:0 14px}.venue-table tbody tr{height:56px;border-top:1px solid #edf0f4}.venue-table tbody tr:hover{background:#fbfcfe}.venue-table td{color:#4b5668;font-size:12px}.pill{display:inline-flex;border-radius:99px;background:#eaf3ff;padding:4px 9px;color:#1769bd;font-size:10px;font-weight:700;white-space:nowrap}.pill--ok{background:#e8f8ee;color:#15803d}.pill--error{background:#fdecec;color:#c43f43}.pill--pending{background:#eaf3ff;color:#1769bd}.pill--other{background:#f1f5f9;color:#475569}.table-foot{padding:12px 17px;border-top:1px solid #edf0f4;color:#8892a2;font-size:10px}.skeleton-rows{padding:16px}.table-empty{min-height:200px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}.table-empty strong{font:700 15px 'Space Grotesk',sans-serif;color:#30394a}.table-empty p{margin:7px 0 0;color:#8993a2;font-size:11px}@media(max-width:850px){.admin-content{padding:25px 18px 40px}}`]
})
export class BookingsAdmin implements OnInit {
  private readonly checkout = inject(CheckoutService);

  // Valores por defecto de los filtros (los que se muestran al entrar)
  readonly defaults: AdminFilterValues = { search: '', status: '', sort: 'newest' };
  readonly values = signal<AdminFilterValues>({ ...this.defaults, page: '1' });
  readonly countedKeys = ['search', 'status'];

  readonly reservas = signal<AdminBooking[]>([]);
  readonly pagination = signal<ShopPagination | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly selects = computed<AdminSelectDef[]>(() => [
    { key: 'status', label: 'Estado', options: [
      { value: '', label: 'Todos' },
      { value: 'pending_payment', label: 'Pendientes de pago' },
      { value: 'confirmed', label: 'Confirmadas' },
      { value: 'cancelled', label: 'Canceladas' },
      { value: 'expired', label: 'Caducadas' }
    ] },
    { key: 'sort', label: 'Orden', options: [
      { value: 'newest', label: 'más recientes' },
      { value: 'oldest', label: 'más antiguas' },
      { value: 'amount_desc', label: 'importe: mayor a menor' },
      { value: 'amount_asc', label: 'importe: menor a mayor' }
    ] }
  ]);

  ngOnInit(): void {
    void this.load();
  }

  onValuesChange(patch: Partial<AdminFilterValues>): void {
    this.values.update(v => ({ ...v, ...patch, page: '1' }));
    void this.load();
  }

  onResetFilters(): void {
    this.values.set({ ...this.defaults, page: '1' });
    void this.load();
  }

  onPageChange(page: number): void {
    this.values.update(v => ({ ...v, page: String(page) }));
    void this.load();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const respuesta = await this.checkout.todasLasReservas(toQueryParams(this.values()));
      this.reservas.set(respuesta.data);
      this.pagination.set(respuesta.pagination);
    } catch (error) {
      this.error.set(getApiErrorMessage(error, 'No se han podido cargar las reservas.'));
    } finally {
      this.loading.set(false);
    }
  }

  etiquetaPedido(estado: string | null): string {
    return estado ? (ETIQUETAS_PEDIDO[estado.toLowerCase()] ?? estado) : '—';
  }

  etiquetaReserva(estado: string): string {
    return ETIQUETAS_RESERVA[estado.toLowerCase()] ?? estado;
  }

  // Color de la etiqueta según el estado: verde = correcto, rojo = cancelado o caducado, azul = pendiente
  claseEstado(estado: string | null): string {
    const clave = (estado ?? '').toLowerCase();
    if (['paid', 'confirmed', 'completed'].includes(clave)) return 'pill--ok';
    if (['cancelled', 'expired', 'failed'].includes(clave)) return 'pill--error';
    if (['pending', 'pending_payment'].includes(clave)) return 'pill--pending';
    return 'pill--other';
  }

}
