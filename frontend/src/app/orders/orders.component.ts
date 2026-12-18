import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { ApiService } from '../shared/api.service';
import { describeError } from '../shared/errors';
import { formatEuro } from '../shared/format';
import { IconComponent } from '../shared/icon.component';
import { Order, Product } from '../shared/models';
import { PageHeaderComponent } from '../shared/page-header.component';
import { StatCardComponent } from '../shared/stat-card.component';

@Component({
  selector: 'app-orders',
  imports: [CommonModule, FormsModule, RouterLink, PageHeaderComponent, StatCardComponent, IconComponent],
  template: `
    <app-page-header
      kicker="Ventes"
      title="Commandes"
      subtitle="Créez et suivez les commandes de vos clients."
    >
      <button type="button" class="btn btn-outline" (click)="load()" [disabled]="isLoading">
        <app-icon name="refresh" [size]="16"></app-icon>
        Actualiser
      </button>
    </app-page-header>

    @if (success) {
      <div class="alert alert-success" role="status" aria-live="polite" data-testid="order-success">
        <app-icon name="check" [size]="18"></app-icon>
        <span>{{ success }}</span>
      </div>
    }

    @if (error) {
      <div class="alert alert-danger" role="alert">
        <app-icon name="alert" [size]="18"></app-icon>
        <span>{{ error }}</span>
      </div>
    }

    <div class="stat-grid stat-grid-3">
      <app-stat-card
        label="Commandes"
        [value]="isLoading ? '…' : orders.length"
        hint="Commandes enregistrées"
        icon="cart"
        tone="blue"
      ></app-stat-card>
      <app-stat-card
        label="Unités commandées"
        [value]="isLoading ? '…' : totalUnits"
        hint="Toutes commandes confondues"
        icon="box"
        tone="teal"
      ></app-stat-card>
      <app-stat-card
        label="Chiffre d’affaires"
        [value]="isLoading ? '…' : formattedRevenue"
        hint="Montant total des commandes"
        icon="euro"
        tone="indigo"
      ></app-stat-card>
    </div>

    <div class="orders-layout">
      <section class="panel">
        <div class="panel-header">
          <div>
            <h2>Nouvelle commande</h2>
            <p>Sélectionnez un produit et indiquez la quantité souhaitée.</p>
          </div>
        </div>

        <div class="panel-body">
          @if (isLoading && products.length === 0) {
            <div class="loading-state">
              <span class="spinner"></span>
              Chargement…
            </div>
          } @else if (products.length === 0) {
            <div class="empty-state compact">
              <span class="empty-icon">
                <app-icon name="box" [size]="24"></app-icon>
              </span>
              <h3>Aucun produit disponible</h3>
              <p>Ajoutez un produit au catalogue avant de créer une commande.</p>
              <a class="btn btn-primary" routerLink="/products">
                <app-icon name="plus" [size]="16"></app-icon>
                Ajouter un produit
              </a>
            </div>
          } @else {
            <form (ngSubmit)="create()" #orderForm="ngForm" novalidate data-testid="order-form">
              <div class="form-field">
                <label for="order-customer">Client</label>
                <input
                  id="order-customer"
                  type="text"
                  class="form-control"
                  name="customer"
                  placeholder="Nom du client"
                  [(ngModel)]="form.customer"
                  #customer="ngModel"
                  required
                  [class.is-invalid]="submitted && customer.invalid"
                />
                @if (submitted && customer.invalid) {
                  <p class="invalid-feedback">Indiquez le nom du client.</p>
                }
              </div>

              <div class="form-field">
                <label for="order-product">Produit</label>
                <select
                  id="order-product"
                  class="form-select"
                  name="productId"
                  [(ngModel)]="form.productId"
                  #product="ngModel"
                  required
                  [class.is-invalid]="submitted && product.invalid"
                >
                  @for (item of products; track item.id) {
                    <option [ngValue]="item.id">
                      {{ item.name }} — {{ item.price | currency: 'EUR' : 'symbol' : '1.2-2' }}
                    </option>
                  }
                </select>
                @if (submitted && product.invalid) {
                  <p class="invalid-feedback">Sélectionnez un produit.</p>
                }
              </div>

              <div class="form-field">
                <label for="order-quantity">Quantité</label>
                <input
                  id="order-quantity"
                  type="number"
                  class="form-control"
                  name="quantity"
                  min="1"
                  step="1"
                  [(ngModel)]="form.quantity"
                  #quantity="ngModel"
                  required
                  [class.is-invalid]="submitted && quantity.invalid"
                />
                @if (submitted && quantity.invalid) {
                  <p class="invalid-feedback">Indiquez une quantité d’au moins 1.</p>
                }
              </div>

              <div class="order-total">
                <span>Total estimé</span>
                <strong>{{ orderPreview | currency: 'EUR' : 'symbol' : '1.2-2' }}</strong>
              </div>

              <button
                type="submit"
                class="btn btn-primary w-100"
                [disabled]="isSaving"
                data-testid="order-submit"
              >
                @if (isSaving) {
                  <span class="spinner spinner-light"></span>
                  Création…
                } @else {
                  Créer la commande
                }
              </button>
            </form>
          }
        </div>
      </section>

      <section class="panel">
        <div class="toolbar">
          <div class="search-field">
            <app-icon name="search" [size]="16"></app-icon>
            <input
              class="form-control"
              type="search"
              placeholder="Rechercher un client ou un produit…"
              aria-label="Rechercher une commande"
              [(ngModel)]="search"
              [ngModelOptions]="{ standalone: true }"
            />
          </div>
          <span class="toolbar-count">{{ filteredOrders.length }} commande(s)</span>
        </div>

        @if (isLoading) {
          <div class="loading-state">
            <span class="spinner"></span>
            Chargement des commandes…
          </div>
        } @else if (orders.length === 0) {
          <div class="empty-state">
            <span class="empty-icon">
              <app-icon name="cart" [size]="26"></app-icon>
            </span>
            <h3>Aucune commande</h3>
            <p>Créez votre première commande à l’aide du formulaire pour suivre votre activité.</p>
          </div>
        } @else if (filteredOrders.length === 0) {
          <div class="empty-state">
            <span class="empty-icon">
              <app-icon name="search" [size]="26"></app-icon>
            </span>
            <h3>Aucun résultat</h3>
            <p>Aucune commande ne correspond à votre recherche.</p>
            <button type="button" class="btn btn-outline" (click)="search = ''">
              Réinitialiser la recherche
            </button>
          </div>
        } @else {
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>N°</th>
                  <th>Client</th>
                  <th>Produit</th>
                  <th class="text-center">Qté</th>
                  <th class="text-right">Total</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                @for (order of filteredOrders; track order.id) {
                  <tr [attr.data-order-id]="order.id">
                    <td class="cell-sub nowrap">CMD-{{ order.id }}</td>
                    <td>
                      <div class="cell-title">{{ order.customer }}</div>
                    </td>
                    <td>{{ productName(order.productId) }}</td>
                    <td class="text-center">{{ order.quantity }}</td>
                    <td class="text-right nowrap">
                      <strong>{{ orderTotal(order) | currency: 'EUR' : 'symbol' : '1.2-2' }}</strong>
                    </td>
                    <td class="cell-sub order-date">
                      <span>{{ order.createdAt | date: 'd MMM yyyy' }}</span>
                      <span>{{ order.createdAt | date: 'HH:mm' }}</span>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    </div>
  `,
})
export class OrdersComponent implements OnInit {
  private readonly api = inject(ApiService);

  products: Product[] = [];
  orders: Order[] = [];
  form: { customer: string; productId: number | null; quantity: number | null } = {
    customer: '',
    productId: null,
    quantity: 1,
  };
  search = '';
  submitted = false;
  isLoading = false;
  isSaving = false;
  success = '';
  error = '';

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.error = '';

    forkJoin({
      products: this.api.getProducts(),
      orders: this.api.getOrders(),
    }).subscribe({
      next: ({ products, orders }) => {
        this.products = [...products].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
        this.orders = orders;

        if (
          this.products.length > 0 &&
          (this.form.productId === null ||
            !this.products.some((product) => product.id === this.form.productId))
        ) {
          this.form.productId = this.products[0].id;
        }

        this.isLoading = false;
      },
      error: (error: HttpErrorResponse) => {
        this.error = describeError(error, 'Impossible de charger les commandes.');
        this.isLoading = false;
      },
    });
  }

  get filteredOrders(): Order[] {
    const query = this.search.trim().toLowerCase();

    return [...this.orders]
      .filter((order) => {
        if (!query) {
          return true;
        }

        const product = this.products.find((item) => item.id === order.productId);
        return (
          order.customer.toLowerCase().includes(query) ||
          (product?.name.toLowerCase().includes(query) ?? false)
        );
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  get totalUnits(): number {
    return this.orders.reduce((total, order) => total + order.quantity, 0);
  }

  get totalRevenue(): number {
    return this.orders.reduce((total, order) => total + this.orderTotal(order), 0);
  }

  get formattedRevenue(): string {
    return formatEuro(this.totalRevenue, 0);
  }

  get orderPreview(): number {
    const product = this.products.find((item) => item.id === this.form.productId);
    const quantity = this.form.quantity === null ? 0 : Number(this.form.quantity);

    if (!product || !Number.isFinite(quantity) || quantity < 0) {
      return 0;
    }

    return product.price * quantity;
  }

  create(): void {
    this.success = '';
    this.error = '';
    this.submitted = true;

    const customer = this.form.customer.trim();
    const productId = this.form.productId === null ? NaN : Number(this.form.productId);
    const quantity = this.form.quantity === null ? NaN : Number(this.form.quantity);

    if (
      !customer ||
      !Number.isInteger(productId) ||
      !Number.isInteger(quantity) ||
      quantity < 1
    ) {
      return;
    }

    this.isSaving = true;

    this.api.createOrder({ customer, productId, quantity }).subscribe({
      next: (order) => {
        this.isSaving = false;
        this.submitted = false;
        this.form = {
          customer: '',
          productId: this.products[0]?.id ?? null,
          quantity: 1,
        };
        this.success = `La commande CMD-${order.id} a été créée pour « ${order.customer} ».`;
        this.load();
      },
      error: (error: HttpErrorResponse) => {
        this.isSaving = false;
        this.error = describeError(error, 'Impossible de créer la commande.');
      },
    });
  }

  productName(productId: number): string {
    return this.products.find((product) => product.id === productId)?.name ?? 'Produit indisponible';
  }

  orderTotal(order: Order): number {
    const product = this.products.find((item) => item.id === order.productId);
    return order.quantity * (product?.price ?? 0);
  }
}
