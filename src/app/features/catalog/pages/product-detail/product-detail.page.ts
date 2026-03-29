import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule, CurrencyPipe, UpperCasePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Product, ProductImage } from '../../../../shared/models/product.model';
import { CartStore } from '../../../../core/state/cart.store';
import { FavoriteApi } from '../../../../core/api/favorite.api';
import { AuthService } from '../../../../core/auth/auth.service';
import { environment } from '../../../../../environments/environment';

@Component({
  selector: 'app-product-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, CurrencyPipe, UpperCasePipe],
  templateUrl: './product-detail.page.html',
  styleUrl: './product-detail.page.scss',
})
export class ProductDetailPage implements OnInit {
  private route       = inject(ActivatedRoute);
  private http        = inject(HttpClient);
  private cartStore   = inject(CartStore);
  private favoriteApi = inject(FavoriteApi);
  private auth        = inject(AuthService);

  product      = signal<Product | null>(null);
  loading      = signal(true);
  selectedSize = signal<string | null>(null);
  showPopover  = signal(false);
  addedOk      = signal(false);
  isFav        = signal(false);
  favLoading   = signal(false); // evita doble click mientras se llama a la API

  readonly sizes: string[] = ['XS', 'S', 'M', 'L', 'XL'];

  allImages = computed((): string[] => {
    const p = this.product();
    if (!p) return [];
    const list: string[] = [];
    if (p.imageUrl) list.push(p.imageUrl);
    p.images?.forEach((img: ProductImage) => list.push(img.imageUrl));
    return list;
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;

    this.http.get<Product>(`${environment.apiUrl}/api/products/${id}`).subscribe({
      next: p => {
        this.product.set(p);
        this.loading.set(false);
        // Si el usuario está autenticado, comprobar si ya es favorito
        if (this.auth.isAuthenticated()) {
          this.favoriteApi.getMyFavoriteIds().subscribe({
            next: ids => this.isFav.set(ids.includes(p.id)),
            error: () => {} // silencioso, no crítico
          });
        }
      },
      error: () => this.loading.set(false),
    });
  }

  getImageSrc(url: string): string {
    if (!url) return '/assets/placeholder.jpg';
    if (url.startsWith('http')) return url;
    return `${environment.apiUrl}/uploads/${url}`;
  }

  toggleFav(): void {
    if (!this.auth.isAuthenticated() || this.favLoading()) return;

    const p = this.product();
    if (!p) return;

    this.favLoading.set(true);

    if (this.isFav()) {
      this.favoriteApi.removeFavorite(p.id).subscribe({
        next:  () => { this.isFav.set(false); this.favLoading.set(false); },
        error: () => this.favLoading.set(false)
      });
    } else {
      this.favoriteApi.addFavorite(p.id).subscribe({
        next:  () => { this.isFav.set(true); this.favLoading.set(false); },
        error: () => this.favLoading.set(false)
      });
    }
  }

  onAddClick(): void {
    if (this.addedOk()) return;
    if (this.selectedSize()) {
      this.confirmAdd(this.selectedSize()!);
    } else {
      this.showPopover.set(true);
    }
  }

  selectSizeFromPopover(size: string): void {
    this.selectedSize.set(size);
    this.showPopover.set(false);
    this.confirmAdd(size);
  }

  closePopover(): void {
    this.showPopover.set(false);
  }

  private confirmAdd(size: string): void {
    const p = this.product();
    if (!p) return;
    this.cartStore.add(p, 1, size);
    this.addedOk.set(true);
    setTimeout(() => {
      this.addedOk.set(false);
      this.selectedSize.set(null);
    }, 2000);
  }
}