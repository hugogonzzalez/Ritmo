import { ShopPagination } from './shop.model';

// Respuesta de los listados paginados del admin (pedidos, reservas...)
export interface PagedResponse<T> {
  success: boolean;
  data: T[];
  pagination: ShopPagination;
}
