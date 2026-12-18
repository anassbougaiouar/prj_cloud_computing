import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Order, OrderInput, Product, ProductInput, Stock, StockInput } from './models';

@Injectable({
  providedIn: 'root',
})
export class ApiService {
  private readonly http = inject(HttpClient);

  getProducts(): Observable<Product[]> {
    return this.http.get<Product[]>('/api/products');
  }

  createProduct(payload: ProductInput): Observable<Product> {
    return this.http.post<Product>('/api/products', payload);
  }

  getInventory(): Observable<Stock[]> {
    return this.http.get<Stock[]>('/api/inventory');
  }

  setStock(productId: number, payload: StockInput): Observable<Stock> {
    return this.http.put<Stock>(`/api/inventory/${productId}`, payload);
  }

  getOrders(): Observable<Order[]> {
    return this.http.get<Order[]>('/api/orders');
  }

  createOrder(payload: OrderInput): Observable<Order> {
    return this.http.post<Order>('/api/orders', payload);
  }
}
