import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { ApiService } from '../shared/api.service';
import { describeError } from '../shared/errors';
import { IconComponent } from '../shared/icon.component';
import { Product, Stock } from '../shared/models';
import { PageHeaderComponent } from '../shared/page-header.component';
import { StatCardComponent } from '../shared/stat-card.component';

type StockStatus = 'in-stock' | 'low' | 'out' | 'untracked';

interface StockRow {
  product: Product;
  quantity: number | null;
  draft: number | null;
  status: StockStatus;
}

const LOW_STOCK_THRESHOLD = 5;

@Component({
  selector: 'app-inventory',
  imports: [CommonModule, FormsModule, RouterLink, PageHeaderComponent, StatCardComponent, IconComponent],
  template: `
    <app-page-header
      kicker="Stocks"
      title="Stocks"
      subtitle="Suivez les quantités disponibles et ajustez-les en quelques clics."
    >
      <button type="button" class="btn btn-outline" (click)="load()" [disabled]="isLoading">
        <app-icon name="refresh" [size]="16"></app-icon>
        Actualiser
      </button>
    </app-page-header>

    @if (success) {
      <div class="alert alert-success" role="status" aria-live="polite" data-testid="stock-success">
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
        label="Références suivies"
        [value]="isLoading ? '…' : trackedCount"
        hint="Produits avec un stock renseigné"
        icon="layers"
        tone="blue"
      ></app-stat-card>
      <app-stat-card
        label="Unités disponibles"
        [value]="isLoading ? '…' : totalUnits"
        hint="Toutes références confondues"
        icon="box"
        tone="teal"
      ></app-stat-card>
      <app-stat-card
        label="Alertes"
        [value]="isLoading ? '…' : alertCount"
        hint="Stock faible ou rupture"
        icon="alert"
        tone="amber"
      ></app-stat-card>
    </div>

    <section class="panel">
      <div class="toolbar">
        <div class="search-field">
          <app-icon name="search" [size]="16"></app-icon>
          <input
            class="form-control"
            type="search"
            placeholder="Rechercher un produit…"
            aria-label="Rechercher un produit"
            [(ngModel)]="search"
            [ngModelOptions]="{ standalone: true }"
          />
        </div>
        <select
          class="form-select"
          aria-label="Filtrer par statut"
          [(ngModel)]="statusFilter"
          [ngModelOptions]="{ standalone: true }"
        >
          <option value="all">Tous les statuts</option>
          <option value="in-stock">En stock</option>
          <option value="low">Stock faible</option>
          <option value="out">Rupture</option>
          <option value="untracked">À renseigner</option>
        </select>
        <span class="toolbar-count">{{ filteredRows.length }} produit(s)</span>
        <span class="toolbar-hint">Seuil d’alerte : {{ lowStockThreshold }} unités</span>
      </div>

      @if (isLoading) {
        <div class="loading-state">
          <span class="spinner"></span>
          Chargement des stocks…
        </div>
      } @else if (rows.length === 0) {
        <div class="empty-state">
          <span class="empty-icon">
            <app-icon name="box" [size]="26"></app-icon>
          </span>
          <h3>Aucun produit à gérer</h3>
          <p>Ajoutez d’abord un produit au catalogue pour pouvoir suivre son stock.</p>
          <a class="btn btn-primary" routerLink="/products">
            <app-icon name="plus" [size]="16"></app-icon>
            Ajouter un produit
          </a>
        </div>
      } @else if (filteredRows.length === 0) {
        <div class="empty-state">
          <span class="empty-icon">
            <app-icon name="search" [size]="26"></app-icon>
          </span>
          <h3>Aucun résultat</h3>
          <p>Aucun produit ne correspond à votre recherche ou au statut sélectionné.</p>
          <button type="button" class="btn btn-outline" (click)="clearFilters()">
            Réinitialiser les filtres
          </button>
        </div>
      } @else {
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Produit</th>
                <th>Quantité</th>
                <th>Statut</th>
                <th class="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              @for (row of filteredRows; track row.product.id) {
                <tr [attr.data-stock-product]="row.product.id">
                  <td>
                    <div class="cell-main">
                      <span class="product-avatar">{{ row.product.name.charAt(0) }}</span>
                      <div>
                        <div class="cell-title">{{ row.product.name }}</div>
                        <div class="cell-sub">{{ row.product.category }}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div class="quantity-cell">
                      <input
                        type="number"
                        class="form-control quantity-input"
                        min="0"
                        step="1"
                        placeholder="0"
                        [(ngModel)]="row.draft"
                        [ngModelOptions]="{ standalone: true }"
                        [attr.aria-label]="'Quantité pour ' + row.product.name"
                        [attr.data-stock-input]="row.product.id"
                      />
                      <span>unité(s)</span>
                    </div>
                  </td>
                  <td>
                    <span [class]="'badge-soft ' + statusTone(row)">{{ statusLabel(row) }}</span>
                  </td>
                  <td class="text-right">
                    <button
                      type="button"
                      class="btn btn-sm btn-outline"
                      [disabled]="!isDirty(row) || savingId === row.product.id"
                      (click)="save(row)"
                      [attr.data-stock-save]="row.product.id"
                    >
                      @if (savingId === row.product.id) {
                        <span class="spinner"></span>
                        Enregistrement…
                      } @else {
                        <app-icon name="check" [size]="15"></app-icon>
                        Enregistrer
                      }
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
})
export class InventoryComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly lowStockThreshold = LOW_STOCK_THRESHOLD;

  products: Product[] = [];
  stocks: Stock[] = [];
  rows: StockRow[] = [];
  search = '';
  statusFilter = 'all';
  isLoading = false;
  savingId: number | null = null;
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
      stocks: this.api.getInventory(),
    }).subscribe({
      next: ({ products, stocks }) => {
        this.products = [...products].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
        this.stocks = stocks;
        this.buildRows();
        this.isLoading = false;
      },
      error: (error: HttpErrorResponse) => {
        this.error = describeError(error, 'Impossible de charger les stocks.');
        this.isLoading = false;
      },
    });
  }

  get filteredRows(): StockRow[] {
    const query = this.search.trim().toLowerCase();

    return this.rows.filter((row) => {
      const matchesQuery =
        !query ||
        row.product.name.toLowerCase().includes(query) ||
        row.product.category.toLowerCase().includes(query);
      const matchesStatus = this.statusFilter === 'all' || row.status === this.statusFilter;
      return matchesQuery && matchesStatus;
    });
  }

  get trackedCount(): number {
    return this.rows.filter((row) => row.quantity !== null).length;
  }

  get totalUnits(): number {
    return this.rows.reduce((total, row) => total + (row.quantity ?? 0), 0);
  }

  get alertCount(): number {
    return this.rows.filter((row) => row.status === 'low' || row.status === 'out').length;
  }

  save(row: StockRow): void {
    this.success = '';
    this.error = '';

    if (row.draft === null || !Number.isInteger(Number(row.draft)) || Number(row.draft) < 0) {
      this.error = 'La quantité doit être un nombre entier positif ou nul.';
      return;
    }

    const quantity = Number(row.draft);
    this.savingId = row.product.id;

    this.api.setStock(row.product.id, { quantity }).subscribe({
      next: (updated) => {
        row.quantity = updated.quantity;
        row.draft = updated.quantity;
        row.status = this.statusFor(updated.quantity);
        this.savingId = null;
        this.success = `Le stock de « ${row.product.name} » a été mis à jour.`;
      },
      error: (error: HttpErrorResponse) => {
        this.savingId = null;
        this.error = describeError(error, 'Impossible de mettre à jour le stock.');
      },
    });
  }

  isDirty(row: StockRow): boolean {
    if (row.draft === null) {
      return row.quantity !== null;
    }

    return row.quantity === null || Number(row.draft) !== row.quantity;
  }

  statusLabel(row: StockRow): string {
    switch (row.status) {
      case 'in-stock':
        return 'En stock';
      case 'low':
        return 'Stock faible';
      case 'out':
        return 'Rupture';
      default:
        return 'À renseigner';
    }
  }

  statusTone(row: StockRow): string {
    switch (row.status) {
      case 'in-stock':
        return 'badge-success';
      case 'low':
        return 'badge-warning';
      case 'out':
        return 'badge-danger';
      default:
        return 'badge-neutral';
    }
  }

  clearFilters(): void {
    this.search = '';
    this.statusFilter = 'all';
  }

  private buildRows(): void {
    const quantityByProduct = new Map(this.stocks.map((stock) => [stock.productId, stock.quantity]));

    this.rows = this.products.map((product) => {
      const tracked = quantityByProduct.has(product.id);
      const quantity = tracked ? (quantityByProduct.get(product.id) ?? 0) : null;

      return {
        product,
        quantity,
        draft: quantity ?? 0,
        status: this.statusFor(quantity),
      };
    });
  }

  private statusFor(quantity: number | null): StockStatus {
    if (quantity === null) {
      return 'untracked';
    }

    if (quantity === 0) {
      return 'out';
    }

    if (quantity <= LOW_STOCK_THRESHOLD) {
      return 'low';
    }

    return 'in-stock';
  }
}
