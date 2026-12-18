import { Routes } from '@angular/router';

import { AdminComponent } from './admin/admin.component';
import { authGuard } from './auth/auth.guard';
import { LoginComponent } from './auth/login.component';
import { DashboardComponent } from './dashboard/dashboard.component';
import { InventoryComponent } from './inventory/inventory.component';
import { OrdersComponent } from './orders/orders.component';
import { ProductsComponent } from './products/products.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'login',
    component: LoginComponent,
    title: 'Connexion · Gestion commerciale',
  },
  {
    path: 'dashboard',
    component: DashboardComponent,
    canActivate: [authGuard],
    title: 'Tableau de bord · Gestion commerciale',
  },
  {
    path: 'products',
    component: ProductsComponent,
    canActivate: [authGuard],
    title: 'Produits · Gestion commerciale',
  },
  {
    path: 'inventory',
    component: InventoryComponent,
    canActivate: [authGuard],
    title: 'Stocks · Gestion commerciale',
  },
  {
    path: 'orders',
    component: OrdersComponent,
    canActivate: [authGuard],
    title: 'Commandes · Gestion commerciale',
  },
  {
    path: 'admin',
    component: AdminComponent,
    canActivate: [authGuard],
    title: 'Administration · Gestion commerciale',
  },
  { path: '**', redirectTo: 'dashboard' },
];
