import { Injectable, inject } from '@angular/core';
import { AdminOrder } from '../models/order.model';
import { PagedResponse } from '../models/paged.model';
import { ApiService } from './api.service';

// Listado paginado de pedidos para el admin
@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly api = inject(ApiService);

  getAll(params: Record<string, string>): Promise<PagedResponse<AdminOrder>> {
    return this.api.get<PagedResponse<AdminOrder>>('orders', params);
  }
}
