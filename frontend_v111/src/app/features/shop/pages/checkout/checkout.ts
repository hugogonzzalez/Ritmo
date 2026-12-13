import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, DestroyRef, ElementRef, OnInit, computed, effect, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { OrderDetail } from '../../../../core/models/order.model';
import { getApiErrorMessage } from '../../../../core/services/api-error.util';
import { CheckoutService } from '../../../../core/services/checkout.service';
import { PaymentService } from '../../../../core/services/payment.service';
import { environment } from '../../../../../environments/environment';
import { ErrorState } from '../../../../shared/components/error-state/error-state';

// Stripe.js se carga desde index.html
declare const Stripe: ((clave: string) => any) | undefined;

// Página de pago. El pago va por Stripe: aquí se muestra la tarjeta de pago y, fuera de producción,
// un botón que simula la confirmación del webhook de Stripe.
@Component({
  selector: 'app-checkout-page',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink, ErrorState],
  template: `
    <section class="checkout">
      <a class="volver" routerLink="/shop/concerts">← Volver a la tienda</a>

      @if (cargando()) {
        <p class="muted">Cargando tu pedido…</p>
      } @else if (error()) {
        <app-error-state [message]="error() ?? ''" (retry)="cargar()" />
      } @else {
        @if (pedido(); as p) {
          <div class="grid">
            <div class="card">
              @if (pagado()) {
                <div class="exito">
                  <h1>¡Pago completado!</h1>
                  <p>Tu reserva ya está confirmada. La puedes ver en tu perfil, en Mis reservas.</p>
                  <p class="muted">Pedido: {{ p.orderNumber }}</p>
                </div>
              } @else if (caducado()) {
                <h1>Pedido cancelado</h1>
                <p class="muted">No se pagó a tiempo y las entradas se han liberado. Vuelve a la tienda para comprar otra vez.</p>
              } @else {
                <div class="cabecera-pago">
                  <div>
                    <h1>Pago del pedido</h1>
                    <p class="muted">Pedido: {{ p.orderNumber }}</p>
                    @if (p.bookingExpiresAt) {
                      <p class="muted">Pagar antes de {{ p.bookingExpiresAt | date: 'dd/MM/yyyy HH:mm' }}, si no la reserva caduca.</p>
                    }
                  </div>
                  @if (segundosRestantes() !== null) {
                    <div class="contador" [class.urgente]="urgente()" [class.agotado]="tiempoAgotado()">
                      <small>Tiempo restante</small>
                      <strong>{{ tiempoAgotado() ? '00:00' : tiempoTexto() }}</strong>
                    </div>
                  }
                </div>
                @if (tiempoAgotado()) {
                  <p class="aviso">Se ha acabado el tiempo. La reserva se está cancelando y ya no puedes pagar este pedido.</p>
                }

                <div class="metodos">
                  <div class="metodo activo">
                    <span class="logo">
                      <svg viewBox="0 0 64 22"><text x="0" y="18" font-family="Arial, sans-serif" font-weight="800" font-size="18" fill="#635bff">stripe</text></svg>
                    </span>
                    <span class="texto">
                      <strong>Tarjeta (Stripe)</strong>
                      <small>Pago seguro gestionado por Stripe</small>
                    </span>
                    <span class="radio" aria-hidden="true"></span>
                  </div>
                </div>
                <div #cardHost class="tarjeta"></div>
                @if (errorPago(); as mensaje) {
                  <p class="aviso">{{ mensaje }}</p>
                }
              }
            </div>

            <aside class="card">
              <h2>Resumen del pedido</h2>
              @for (linea of p.items; track $index) {
                <div class="linea">
                  <div>
                    <strong>{{ linea.concertTitle ?? 'Concierto' }}</strong>
                    <small>{{ linea.variantName ?? '' }} · {{ linea.city ?? '' }} · {{ linea.quantity }} x {{ linea.unitPrice | currency: 'EUR' }}</small>
                  </div>
                  <span>{{ linea.subtotal | currency: 'EUR' }}</span>
                </div>
              }
              <div class="total">
                <span>Total</span>
                <strong>{{ p.amount | currency: 'EUR' }}</strong>
              </div>

              @if (pagado()) {
                <a class="pagar" routerLink="/shop/concerts">Seguir explorando conciertos</a>
              } @else {
                <button type="button" class="pagar" [disabled]="!puedePagar()" (click)="pagar()">{{ textoBoton() }}</button>
              }
            </aside>
          </div>
        }
      }
    </section>
  `,
  styles: `
    .checkout { max-width: 1000px; margin: 0 auto; padding: 24px; font-family: 'DM Sans', sans-serif; color: #0f172a; }
    .volver { color: #1769bd; font-size: 13px; font-weight: 600; text-decoration: none; }
    .grid { display: grid; grid-template-columns: 1.4fr 1fr; gap: 20px; margin-top: 16px; align-items: start; }
    .card { border: 1px solid #e2e8f0; border-radius: 16px; background: #fff; padding: 24px; }
    h1 { margin: 0 0 6px; font: 700 22px 'Space Grotesk', sans-serif; }
    h2 { margin: 0 0 14px; font: 700 16px 'Space Grotesk', sans-serif; }
    .muted { color: #64748b; font-size: 13px; margin: 0; }
    .cabecera-pago { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    .contador { border: 1px solid #bfdbfe; background: #eff6ff; border-radius: 12px; padding: 8px 12px; text-align: center; min-width: 118px; }
    .contador small { display: block; color: #1769bd; font-size: 11px; font-weight: 600; }
    .contador strong { display: block; font: 700 22px 'Space Grotesk', sans-serif; color: #1769bd; font-variant-numeric: tabular-nums; }
    .contador.urgente, .contador.agotado { border-color: #fecaca; background: #fef2f2; }
    .contador.urgente small, .contador.urgente strong, .contador.agotado small, .contador.agotado strong { color: #c43f43; }
    .aviso { margin: 12px 0 0; padding: 10px 12px; border-radius: 10px; background: #fef2f2; color: #c43f43; font-size: 13px; }
    .exito h1 { color: #15803d; }
    .exito p { margin: 8px 0 0; font-size: 14px; }
    .metodos { display: grid; gap: 10px; margin-top: 18px; }
    .metodo { display: flex; align-items: center; gap: 14px; width: 100%; text-align: left; border: 1.5px solid #e2e8f0; border-radius: 12px; background: #fff; padding: 14px 16px; font-family: inherit; }
    .metodo.activo { border-color: #0878f9; background: #f5f9ff; box-shadow: 0 0 0 3px #0878f91f; }
    .logo { width: 64px; height: 30px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .logo svg { width: 100%; height: 100%; }
    .texto { display: flex; flex-direction: column; flex: 1; }
    .texto small { color: #64748b; font-size: 12px; margin-top: 2px; }
    .radio { width: 18px; height: 18px; border-radius: 50%; border: 2px solid #0878f9; background: radial-gradient(circle, #0878f9 0 4px, #fff 5px); flex-shrink: 0; }
    .tarjeta { border: 1.5px solid #e2e8f0; border-radius: 12px; padding: 14px 16px; margin-top: 14px; background: #fff; }
    .linea { display: flex; justify-content: space-between; gap: 12px; padding: 10px 0; border-bottom: 1px solid #f1f5f9; font-size: 13px; }
    .linea small { display: block; color: #64748b; margin-top: 2px; }
    .total { display: flex; justify-content: space-between; align-items: center; margin-top: 14px; font-size: 14px; }
    .total strong { font-size: 22px; }
    .pagar { display: block; width: 100%; margin-top: 18px; border: 0; border-radius: 12px; background: #0878f9; color: #fff; padding: 13px; font-size: 14px; font-weight: 700; text-align: center; text-decoration: none; cursor: pointer; font-family: inherit; }
    .pagar:disabled { opacity: 0.5; cursor: default; }
    @media (max-width: 800px) { .grid { grid-template-columns: 1fr; } }
  `
})
export class CheckoutPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly checkout = inject(CheckoutService);
  private readonly payments = inject(PaymentService);
  // Hueco donde Stripe pinta el campo de tarjeta (solo existe mientras el pedido está pendiente)
  private readonly hueco = viewChild<ElementRef<HTMLDivElement>>('cardHost');
  private tarjeta: any = null;
  private stripe: any = null;

  readonly orderId = this.route.snapshot.paramMap.get('orderId') ?? '';

  readonly pedido = signal<OrderDetail | null>(null);
  readonly cargando = signal(true);
  readonly pagando = signal(false);
  readonly error = signal<string | null>(null);
  readonly errorPago = signal<string | null>(null);

  readonly pagado = computed(() => this.pedido()?.status === 'paid');
  readonly caducado = computed(() => this.pedido()?.status === 'cancelled');
  readonly puedePagar = computed(() => this.pedido()?.status === 'pending' && !this.pagando() && !this.tiempoAgotado());
  // Tiempo restante del plazo de pago (en segundos)
  readonly ahora = signal(Date.now());
  readonly segundosRestantes = computed(() => {
    const limite = this.pedido()?.bookingExpiresAt;
    if (!limite) return null;
    return Math.max(0, Math.floor((new Date(limite).getTime() - this.ahora()) / 1000));
  });
  readonly tiempoAgotado = computed(() => this.segundosRestantes() === 0);
  readonly urgente = computed(() => (this.segundosRestantes() ?? Infinity) <= 300);
  readonly tiempoTexto = computed(() => {
    const segundos = this.segundosRestantes() ?? 0;
    const minutos = Math.floor(segundos / 60);
    return `${String(minutos).padStart(2, '0')}:${String(segundos % 60).padStart(2, '0')}`;
  });

  private intentosTrasCaducar = 0;
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    // Monta el campo de tarjeta cuando aparece el hueco y lo quita cuando desaparece
    effect(() => {
      const elemento = this.hueco()?.nativeElement;
      if (elemento && !this.tarjeta && typeof Stripe !== 'undefined') {
        this.stripe ??= Stripe(environment.stripePublishableKey);
        this.tarjeta = this.stripe.elements().create('card');
        this.tarjeta.mount(elemento);
      } else if (!elemento && this.tarjeta) {
        this.tarjeta.destroy();
        this.tarjeta = null;
      }
    });
    this.destroyRef.onDestroy(() => this.tarjeta?.destroy());
  }

  readonly textoBoton = computed(() => (this.pagando() ? 'Procesando…' : `Pagar ${this.formatear(this.pedido()?.amount ?? 0)}`));

  ngOnInit(): void {
    const reloj = setInterval(() => {
      this.ahora.set(Date.now());
      // Tras caducar, mientras siga pendiente, vuelve a leer el pedido cada 10 segundos
      if (this.tiempoAgotado() && this.pedido()?.status === 'pending' && ++this.intentosTrasCaducar % 10 === 0) {
        void this.refrescarSilencioso();
      }
    }, 1000);
    this.destroyRef.onDestroy(() => clearInterval(reloj));
    void this.cargar();
  }

  // Vuelve a leer el pedido sin mostrar la pantalla de carga
  private async refrescarSilencioso(): Promise<void> {
    try {
      const respuesta = await this.checkout.obtenerPedido(this.orderId);
      this.pedido.set(respuesta.data);
    } catch {
      // Se reintentará en el siguiente ciclo
    }
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set(null);
    try {
      const respuesta = await this.checkout.obtenerPedido(this.orderId);
      this.pedido.set(respuesta.data);
    } catch (error) {
      this.error.set(getApiErrorMessage(error, 'No se ha podido cargar el pedido.'));
    } finally {
      this.cargando.set(false);
    }
  }

  // 1) Pide el intento de pago al backend  2) Stripe cobra con la tarjeta  3) El backend confirma el cobro
  async pagar(): Promise<void> {
    if (!this.puedePagar() || !this.tarjeta || !this.stripe) return;

    this.pagando.set(true);
    this.errorPago.set(null);
    try {
      const intento = await this.payments.crearIntent(this.orderId);

      // El cobro ya estaba hecho (se cerró la página antes de confirmar): no se vuelve a cobrar
      if (intento.data.alreadyPaid) {
        await this.payments.confirmar(this.orderId);
        await this.cargar();
        return;
      }

      const resultado = await this.stripe.confirmCardPayment(intento.data.client_secret ?? '', {
        payment_method: { card: this.tarjeta }
      });

      if (resultado.error) {
        this.errorPago.set(resultado.error.message ?? 'El pago no se ha completado.');
        return;
      }
      if (resultado.paymentIntent?.status !== 'succeeded') {
        this.errorPago.set('El pago no se ha completado. Inténtalo de nuevo.');
        return;
      }

      await this.payments.confirmar(this.orderId);
      await this.cargar();
    } catch (error) {
      this.errorPago.set(getApiErrorMessage(error, 'No se ha podido completar el pago.'));
    } finally {
      this.pagando.set(false);
    }
  }

  formatear(valor: number): string {
    return new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(valor);
  }
}
