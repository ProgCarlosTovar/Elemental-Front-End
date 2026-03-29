import { Component, OnInit, signal, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FavoriteApi } from '../../core/api/favorite.api';
import { CartStore }   from '../../core/state/cart.store';
import { AuthService } from '../../core/auth/auth.service';
import { Product } from '../../shared/models/product.model';

@Component({
  selector: 'app-favorites',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './favorites.page.html',
  styleUrls: ['./favorites.page.scss']
})
export class FavoritesPage implements OnInit {
  private favoriteApi = inject(FavoriteApi);
  private cart        = inject(CartStore);
  private auth        = inject(AuthService);
  private router      = inject(Router);

  favorites  = signal<Product[]>([]);
  loading    = signal(true);
  error      = signal<string | null>(null);
  addedId    = signal<number | null>(null); // feedback visual al añadir al carrito

  userName = computed(() => this.auth.name() || 'FAVORITOS');
  count    = computed(() => this.favorites().length);

ngOnInit(): void {
  this.favoriteApi.getMyFavorites().subscribe({
    next: (data: any[]) => {
      // El backend devuelve productId en lugar de id — normalizamos
      const mapped = data.map(item => ({ ...item, id: item.productId }));
      this.favorites.set(mapped);
      this.loading.set(false);
    },
    error: () => { this.error.set('Error al cargar favoritos.'); this.loading.set(false); }
  });
}

  remove(product: Product): void {
    this.favoriteApi.removeFavorite(product.id).subscribe({
      next: () => this.favorites.update(list => list.filter(p => p.id !== product.id))
    });
  }

  addToCart(product: Product): void {
    this.cart.add(product, 1);
    this.addedId.set(product.id);
    setTimeout(() => this.addedId.set(null), 1500);
  }

  goToDetail(id: number): void {
    this.router.navigate(['/products', id]);
  }

  isLowStock(product: Product): boolean {
    return product.stock > 0 && product.stock <= 5;
  }

  isOutOfStock(product: Product): boolean {
    return product.stock === 0;
  }

  formatIndex(i: number): string {
    return String(i + 1).padStart(2, '0');
  }
}