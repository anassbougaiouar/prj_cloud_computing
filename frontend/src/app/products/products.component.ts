import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ApiService } from '../shared/api.service';
import { describeError } from '../shared/errors';
import { IconComponent } from '../shared/icon.component';
import { Product } from '../shared/models';
import { PageHeaderComponent } from '../shared/page-header.component';

@Component({
  selector: 'app-products',
  imports: [CommonModule, FormsModule, PageHeaderComponent, IconComponent],
  template: `
    <app-page-header
      kicker="Catalogue"
      title="Produits"
      subtitle="Consultez votre catalogue et ajoutez de nouveaux produits."
    >
      <button type="button" class="btn btn-outline" (click)="load()" [disabled]="isLoading">
        <app-icon name="refresh" [size]="16"></app-icon>
        Actualiser
      </button>
      <button
        type="button"
        class="btn btn-primary"
        (click)="toggleForm()"
        data-testid="product-form-toggle"
      >
        <app-icon [name]="showForm ? 'close' : 'plus'" [size]="16"></app-icon>
        {{ showForm ? 'Fermer' : 'Nouveau produit' }}
      </button>
    </app-page-header>

    @if (success) {
      <div class="alert alert-success" role="status" aria-live="polite" data-testid="product-success">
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

    @if (showForm) {
      <section class="panel form-panel">
        <div class="panel-header">
          <div>
            <h2>Nouveau produit</h2>
            <p>Renseignez les informations du produit à ajouter au catalogue.</p>
          </div>
        </div>

        <form
          (ngSubmit)="create()"
          #productForm="ngForm"
          novalidate
          class="panel-body"
          data-testid="product-form"
        >
          <div class="form-grid-2">
            <div class="form-field">
              <label for="product-name">Nom du produit</label>
              <input
                id="product-name"
                type="text"
                class="form-control"
                name="name"
                placeholder="Ex. Clavier mécanique"
                [(ngModel)]="form.name"
                #name="ngModel"
                required
                [class.is-invalid]="submitted && name.invalid"
              />
              @if (submitted && name.invalid) {
                <p class="invalid-feedback">Indiquez le nom du produit.</p>
              }
            </div>

            <div class="form-field">
              <label for="product-category">Catégorie</label>
              <input
                id="product-category"
                type="text"
                class="form-control"
                name="category"
                list="category-options"
                placeholder="Ex. Périphériques"
                [(ngModel)]="form.category"
                #category="ngModel"
                required
                [class.is-invalid]="submitted && category.invalid"
              />
              <datalist id="category-options">
                @for (category of categories; track category) {
                  <option [value]="category"></option>
                }
              </datalist>
              @if (submitted && category.invalid) {
                <p class="invalid-feedback">Indiquez une catégorie.</p>
              }
            </div>
          </div>

          <div class="form-field">
            <label for="product-price">Prix unitaire</label>
            <div class="input-suffix">
              <input
                id="product-price"
                type="number"
                class="form-control"
                name="price"
                min="0"
                step="0.01"
                placeholder="0,00"
                [(ngModel)]="form.price"
                #price="ngModel"
                required
                [class.is-invalid]="submitted && (price.invalid || form.price === null)"
              />
              <span>€</span>
            </div>
            @if (submitted && (price.invalid || form.price === null)) {
              <p class="invalid-feedback">Indiquez un prix positif ou nul.</p>
            }
          </div>

          <div class="form-actions">
            <button
              type="submit"
              class="btn btn-primary"
              [disabled]="isSaving"
              data-testid="product-submit"
            >
              @if (isSaving) {
                <span class="spinner spinner-light"></span>
                Ajout…
              } @else {
                Ajouter le produit
              }
            </button>
            <button type="button" class="btn btn-ghost" (click)="cancelForm()">Annuler</button>
          </div>
        </form>
      </section>
    }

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
          aria-label="Filtrer par catégorie"
          [(ngModel)]="categoryFilter"
          [ngModelOptions]="{ standalone: true }"
        >
          <option value="">Toutes les catégories</option>
          @for (category of categories; track category) {
            <option [value]="category">{{ category }}</option>
          }
        </select>
        <span class="toolbar-count">{{ filteredProducts.length }} produit(s)</span>
      </div>

      @if (isLoading) {
        <div class="loading-state">
          <span class="spinner"></span>
          Chargement du catalogue…
        </div>
      } @else if (products.length === 0) {
        <div class="empty-state">
          <span class="empty-icon">
            <app-icon name="box" [size]="26"></app-icon>
          </span>
          <h3>Aucun produit au catalogue</h3>
          <p>Ajoutez votre premier produit pour commencer à gérer votre activité.</p>
          <button type="button" class="btn btn-primary" (click)="toggleForm()">
            <app-icon name="plus" [size]="16"></app-icon>
            Ajouter un produit
          </button>
        </div>
      } @else if (filteredProducts.length === 0) {
        <div class="empty-state">
          <span class="empty-icon">
            <app-icon name="search" [size]="26"></app-icon>
          </span>
          <h3>Aucun résultat</h3>
          <p>Aucun produit ne correspond à votre recherche ou au filtre sélectionné.</p>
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
                <th>Catégorie</th>
                <th class="text-right">Prix</th>
              </tr>
            </thead>
            <tbody>
              @for (product of filteredProducts; track product.id) {
                <tr [attr.data-product-id]="product.id">
                  <td>
                    <div class="cell-main">
                      <span class="product-avatar">{{ product.name.charAt(0) }}</span>
                      <div>
                        <div class="cell-title">{{ product.name }}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span class="badge-soft badge-neutral">{{ product.category }}</span>
                  </td>
                  <td class="text-right">
                    <strong>{{ product.price | currency: 'EUR' : 'symbol' : '1.2-2' }}</strong>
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
export class ProductsComponent implements OnInit {
  private readonly api = inject(ApiService);

  products: Product[] = [];
  form: { name: string; category: string; price: number | null } = {
    name: '',
    category: '',
    price: null,
  };
  search = '';
  categoryFilter = '';
  showForm = false;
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

    this.api.getProducts().subscribe({
      next: (products) => {
        this.products = [...products].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
        this.isLoading = false;
      },
      error: (error: HttpErrorResponse) => {
        this.error = describeError(error, 'Impossible de charger les produits.');
        this.isLoading = false;
      },
    });
  }

  get categories(): string[] {
    return [...new Set(this.products.map((product) => product.category.trim()).filter(Boolean))].sort(
      (a, b) => a.localeCompare(b, 'fr'),
    );
  }

  get filteredProducts(): Product[] {
    const query = this.search.trim().toLowerCase();

    return this.products.filter((product) => {
      const matchesQuery =
        !query ||
        product.name.toLowerCase().includes(query) ||
        product.category.toLowerCase().includes(query);
      const matchesCategory = !this.categoryFilter || product.category === this.categoryFilter;
      return matchesQuery && matchesCategory;
    });
  }

  toggleForm(): void {
    this.showForm = !this.showForm;
    this.submitted = false;
    this.error = '';

    if (!this.showForm) {
      this.resetForm();
    }
  }

  cancelForm(): void {
    this.showForm = false;
    this.submitted = false;
    this.error = '';
    this.resetForm();
  }

  create(): void {
    this.success = '';
    this.error = '';
    this.submitted = true;

    const name = this.form.name.trim();
    const category = this.form.category.trim();
    const price = this.form.price === null ? NaN : Number(this.form.price);

    if (!name || !category || !Number.isFinite(price) || price < 0) {
      return;
    }

    this.isSaving = true;

    this.api.createProduct({ name, category, price }).subscribe({
      next: (product) => {
        this.isSaving = false;
        this.showForm = false;
        this.submitted = false;
        this.resetForm();
        this.success = `Le produit « ${product.name} » a été ajouté au catalogue.`;
        this.load();
      },
      error: (error: HttpErrorResponse) => {
        this.isSaving = false;
        this.error = describeError(error, 'Impossible d’ajouter le produit.');
      },
    });
  }

  clearFilters(): void {
    this.search = '';
    this.categoryFilter = '';
  }

  private resetForm(): void {
    this.form = { name: '', category: '', price: null };
  }
}
