// Límite de entradas de un mismo tipo en el carrito (igual que en el backend)
export const MAX_POR_ENTRADA = 10;

// Una línea del carrito: un tipo de entrada y cuántas se quieren. Los totales los calcula el backend.
export interface CartItem {
  _id: string;
  variantId: string;
  variantName: string;
  performanceId: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  available: number;
  city: string;
  startsAt: string;
  concertId: string;
  concertTitle: string;
  concertSlug: string;
  concertImage: string | null;
}

export interface Cart {
  cartId: string;
  items: CartItem[];
  totalItems: number;
  total: number;
}
