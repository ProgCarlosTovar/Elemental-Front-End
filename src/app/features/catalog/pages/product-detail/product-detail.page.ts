import { Component, OnInit, signal, computed, inject, HostListener } from '@angular/core';
import { CommonModule, CurrencyPipe, UpperCasePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Product, ProductImage } from '../../../../shared/models/product.model';
import { CartStore } from '../../../../core/state/cart.store';
import { FavoriteApi } from '../../../../core/api/favorite.api';
import { AuthService } from '../../../../core/auth/auth.service';
import { environment } from '../../../../../environments/environment';

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink, CurrencyPipe, UpperCasePipe],
  templateUrl: './product-detail.page.html',
  styleUrl: './product-detail.page.scss',
})
export class ProductDetailPage implements OnInit {
  private readonly route       = inject(ActivatedRoute);
  private readonly http        = inject(HttpClient);
  private readonly cartStore   = inject(CartStore);
  private readonly favoriteApi = inject(FavoriteApi);
  private readonly auth        = inject(AuthService);

  product      = signal<Product | null>(null);
  loading      = signal(true);
  selectedSize = signal<string | null>(null);
  showPopover  = signal(false);
  addedOk      = signal(false);
  isFav        = signal(false);
  favLoading   = signal(false);
  zoomedImageIndex = signal<number | null>(null);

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
        if (this.auth.isAuthenticated()) {
          this.favoriteApi.getMyFavoriteIds().subscribe({
            next: ids => this.isFav.set(ids.includes(p.id)),
            error: () => {}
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

  openZoom(index: number): void {
    const images = this.allImages();
    if (index < 0 || index >= images.length) return;

    this.zoomedImageIndex.set(index);
    document.body.style.overflow = 'hidden';
  }

  closeZoom(): void {
    this.zoomedImageIndex.set(null);
    document.body.style.overflow = '';
  }

  showPreviousZoomImage(): void {
    const currentIndex = this.zoomedImageIndex();
    const images = this.allImages();
    if (currentIndex === null || images.length < 2) return;

    const previousIndex = currentIndex === 0 ? images.length - 1 : currentIndex - 1;
    this.zoomedImageIndex.set(previousIndex);
  }

  showNextZoomImage(): void {
    const currentIndex = this.zoomedImageIndex();
    const images = this.allImages();
    if (currentIndex === null || images.length < 2) return;

    const nextIndex = currentIndex === images.length - 1 ? 0 : currentIndex + 1;
    this.zoomedImageIndex.set(nextIndex);
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.zoomedImageIndex() !== null) {
      this.closeZoom();
    }
  }

  @HostListener('document:keydown.arrowleft')
  onArrowLeftKey(): void {
    if (this.zoomedImageIndex() !== null) {
      this.showPreviousZoomImage();
    }
  }

  @HostListener('document:keydown.arrowright')
  onArrowRightKey(): void {
    if (this.zoomedImageIndex() !== null) {
      this.showNextZoomImage();
    }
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

  ngOnDestroy(): void {
    document.body.style.overflow = '';
  }
}
