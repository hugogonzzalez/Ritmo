import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { ApiResponse } from '../models/api.model';
import { Cart } from '../models/cart.model';
import { ApiService } from './api.service';
import { AuthStore } from '../stores/auth.store';

const CARRITO_VACIO: Cart = { cartId: '', items: [], totalItems: 0, total: 0 };

// Carrito del cliente. Se carga al iniciar sesión y vuelve a vacío al cerrarla.
// Cada acción devuelve el carrito completo, así que la cabecera siempre muestra el número correcto.
@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthStore);

  readonly cart = signal<Cart>(CARRITO_VACIO);
  readonly loading = signal(false);
  readonly totalItems = computed(() => this.cart().totalItems);

  constructor() {
    effect(() => {
      if (this.auth.isAuthenticated()) {
        untracked(() => void this.cargar());
      } else {
        this.cart.set(CARRITO_VACIO);
      }
    });
  }

  async cargar(): Promise<void> {
    this.loading.set(true);
    try {
      const respuesta = await this.api.get<ApiResponse<Cart>>('cart');
      this.cart.set(respuesta.data);
    } catch {
      // El interceptor de errores ya avisa
    } finally {
      this.loading.set(false);
    }
  }

  // claveIdempotencia: la genera el botón por cada clic, así un doble clic no suma dos veces
  async agregar(variantId: string, quantity = 1, claveIdempotencia?: string): Promise<void> {
    const cabeceras: Record<string, string> = claveIdempotencia ? { 'Idempotency-Key': claveIdempotencia } : {};
    const respuesta = await this.api.post<ApiResponse<Cart>>('cart/items', { variantId, quantity }, cabeceras);
    this.cart.set(respuesta.data);
  }

  async actualizar(itemId: string, quantity: number): Promise<void> {
    const respuesta = await this.api.put<ApiResponse<Cart>>(`cart/items/${itemId}`, { quantity });
    this.cart.set(respuesta.data);
  }

  async quitar(itemId: string): Promise<void> {
    const respuesta = await this.api.delete<ApiResponse<Cart>>(`cart/items/${itemId}`);
    this.cart.set(respuesta.data);
  }

  async vaciar(): Promise<void> {
    const respuesta = await this.api.delete<ApiResponse<Cart>>('cart/clear');
    this.cart.set(respuesta.data);
  }
}
