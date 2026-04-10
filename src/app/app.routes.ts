import { Routes } from '@angular/router';
import { ShellComponent }      from './layouts/shell/shell.component';
import { AdminShellComponent } from './layouts/admin-shell/admin-shell.component';
import { MyShellComponent }    from './layouts/my-shell/my-shell.component';
import { authGuard }           from './core/auth/auth.guard';
import { adminGuard }          from './core/auth/admin.guard';

export const routes: Routes = [

  // ════════════════════════════════════════════════
  //  SHELL CLIENTE
  // ════════════════════════════════════════════════
  {
    path: '',
    component: ShellComponent,
    children: [

      // Público
      {
        path: '',
        loadComponent: () =>
          import('./features/catalog/pages/catalog/catalog.page')
            .then(m => m.CatalogPage),
      },
      {
        path: 'products/:id',
        loadComponent: () =>
          import('./features/catalog/pages/product-detail/product-detail.page')
            .then(m => m.ProductDetailPage),
      },
      {
        path: 'login',
        loadComponent: () =>
          import('./features/auth/login/login.page')
            .then(m => m.LoginPage),
      },
      {
        path: 'register',
        loadComponent: () =>
          import('./features/auth/register/register.page')
            .then(m => m.RegisterPage),
      },

      // ── MY SHELL — protegido ──────────────────────
      {
        path: 'my',
        component: MyShellComponent,
        canMatch: [authGuard],
        children: [
          {
            path: 'cart',
            loadComponent: () =>
              import('./features/cart/pages/cart.page')
                .then(m => m.CartPage),
          },
          {
            path: 'checkout',
            loadComponent: () =>
              import('./features/checkout/pages/checkout.page')
                .then(m => m.CheckoutPage),
          },
          {
            path: 'checkout/confirm/:id',
            loadComponent: () =>
              import('./features/checkout/pages/checkout-confirm.page')
                .then(m => m.CheckoutConfirmPage),
          },
          {
            path: 'orders',
            loadComponent: () =>
              import('./features/orders/pages/orders/orders.page')
                .then(m => m.OrdersPage),
          },
          {
            path: 'orders/:id',
            loadComponent: () =>
              import('./features/orders/pages/order-detail/order-detail.page')
                .then(m => m.OrderDetailPage),
          },
          {
            path: 'profile',
            loadComponent: () =>
              import('./features/profile/pages/profile.page')
                .then(m => m.ProfilePage),
          },
          {
            path: 'favorites',
            loadComponent: () =>
              import('./features/favorites/favorites.page')
                .then(m => m.FavoritesPage),
          },
          {
            path: 'payment',
            loadComponent: () =>
              import('./features/payment/payment.page')
                .then(m => m.PaymentPage),
          },
          {
            path: 'notifications',
            loadComponent: () => import('./features/notifications/pages/notifications.page')
              .then(m => m.NotificationsPage)
          },
        ],
      },
    ],
  },

  // ════════════════════════════════════════════════
  //  SHELL ADMIN
  // ════════════════════════════════════════════════
  {
    path: 'admin',
    component: AdminShellComponent,
    canMatch: [adminGuard],
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/admin/pages/admin-dashboard.page')
            .then(m => m.AdminDashboardPage),
      },
      {
        path: 'products',
        loadComponent: () =>
          import('./features/admin/pages/admin-products.page')
            .then(m => m.AdminProductsPage),
      },
      {
        path: 'categories',
        loadComponent: () =>
          import('./features/admin/pages/admin-categories.page')
            .then(m => m.AdminCategoriesPage),
      },
      {
        path: 'orders',
        loadComponent: () =>
          import('./features/admin/pages/admin-orders.page')
            .then(m => m.AdminOrdersPage),
      },
      {
        path: 'users',
        loadComponent: () =>
          import('./features/admin/pages/admin-users/admin-users.page')
            .then(m => m.AdminUsersPage),
      },
    ],
  },

  {
    path: '**',
    loadComponent: () =>
      import('./features/not-found/not-found.page').then(m => m.NotFoundPage),
  },
];