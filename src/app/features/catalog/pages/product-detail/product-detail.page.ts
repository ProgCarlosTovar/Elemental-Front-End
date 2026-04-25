import { Component, OnDestroy, OnInit, signal, computed, inject, HostListener } from '@angular/core';
import { CommonModule, CurrencyPipe, UpperCasePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Product, ProductImage } from '../../../../shared/models/product.model';
import { CartStore } from '../../../../core/state/cart.store';
import { FavoriteApi } from '../../../../core/api/favorite.api';
import { AuthService } from '../../../../core/auth/auth.service';
import { environment } from '../../../../../environments/environment';
import { finalize } from 'rxjs/operators';

type AuthModalContext = 'favorite' | 'cart';

const CLOTHING_SIZES = ['XS', 'S', 'M', 'L', 'XL'];
const SHOE_SIZES = Array.from({ length: 8 }, (_, index) => String(index + 37));
const SHOE_CATEGORY_KEYWORDS = ['zapato', 'calzado', 'zapatilla', 'bota', 'botin'];

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink, CurrencyPipe, UpperCasePipe],
  templateUrl: './product-detail.page.html',
  styleUrl: './product-detail.page.scss',
})
export class ProductDetailPage implements OnInit, OnDestroy {
  private readonly route       = inject(ActivatedRoute);
  private readonly router      = inject(Router);
  private readonly http        = inject(HttpClient);
  private readonly cartStore   = inject(CartStore);
  private readonly favoriteApi = inject(FavoriteApi);
  private readonly auth        = inject(AuthService);
  private favoriteNoticeTimeoutId: number | null = null;
  private addToCartTimeoutId: number | null = null;

  product            = signal<Product | null>(null);
  loading            = signal(true);
  selectedSize       = signal<string | null>(null);
  showPopover        = signal(false);
  addedOk            = signal(false);
  isFav              = signal(false);
  favLoading         = signal(false);
  showFavoriteNotice = signal(false);
  favoriteNoticeText = signal('');
  showLoginModal     = signal(false);
  loginModalContext  = signal<AuthModalContext>('favorite');
  zoomedImageIndex = signal<number | null>(null);
  isZoomFullscreen = signal(false);

  readonly availableSizes = computed(() => {
    const p = this.product();
    return this.isShoeProduct(p) ? SHOE_SIZES : CLOTHING_SIZES;
  });

  readonly loginModalContent = computed(() => {
    const content: Record<AuthModalContext, { label: string; descriptionId: string; text: string }> = {
      favorite: {
        label: 'Iniciar sesión para favoritos',
        descriptionId: 'favorites-login-description',
        text: 'Para poder agregar este producto a favoritos, primero debes iniciar sesión.',
      },
      cart: {
        label: 'Iniciar sesión para comprar',
        descriptionId: 'cart-login-description',
        text: 'Para realizar la compra de este producto primero debes de iniciar sesion.',
      },
    };

    return content[this.loginModalContext()];
  });

  readonly galleryImages = computed((): Array<{ previewUrl: string; zoomUrl: string }> => {
    const p = this.product();
    if (!p) return [];

    const images = p.images ?? [];
    if (images.length > 0) {
      return images.map((img: ProductImage) => ({
        previewUrl: img.imageUrl,
        zoomUrl: img.zoomImageUrl || img.imageUrl,
      }));
    }

    if (!p.imageUrl) return [];

    return [{ previewUrl: p.imageUrl, zoomUrl: p.imageUrl }];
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
    const images = this.galleryImages();
    if (index < 0 || index >= images.length) return;

    this.zoomedImageIndex.set(index);
    this.isZoomFullscreen.set(false);
    document.body.style.overflow = 'hidden';
  }

  closeZoom(): void {
    this.zoomedImageIndex.set(null);
    this.isZoomFullscreen.set(false);
    document.body.style.overflow = '';
  }

  selectZoomImage(index: number): void {
    const images = this.galleryImages();
    if (index < 0 || index >= images.length) return;

    this.zoomedImageIndex.set(index);
    this.isZoomFullscreen.set(false);
  }

  toggleZoomFullscreen(): void {
    if (this.zoomedImageIndex() === null) return;
    this.isZoomFullscreen.update(value => !value);
  }

  showPreviousZoomImage(): void {
    const currentIndex = this.zoomedImageIndex();
    const images = this.galleryImages();
    if (currentIndex === null || images.length < 2) return;

    const previousIndex = currentIndex === 0 ? images.length - 1 : currentIndex - 1;
    this.zoomedImageIndex.set(previousIndex);
  }

  showNextZoomImage(): void {
    const currentIndex = this.zoomedImageIndex();
    const images = this.galleryImages();
    if (currentIndex === null || images.length < 2) return;

    const nextIndex = currentIndex === images.length - 1 ? 0 : currentIndex + 1;
    this.zoomedImageIndex.set(nextIndex);
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.showLoginModal()) {
      this.closeLoginModal();
      return;
    }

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
    if (this.favLoading()) return;

    if (!this.ensureAuthenticated('favorite')) return;

    const p = this.product();
    if (!p) return;

    this.favLoading.set(true);

    if (this.isFav()) {
      this.favoriteApi.removeFavorite(p.id)
        .pipe(finalize(() => this.favLoading.set(false)))
        .subscribe({
          next: () => this.isFav.set(false),
          error: () => {}
        });
    } else {
      this.favoriteApi.addFavorite(p.id)
        .pipe(finalize(() => this.favLoading.set(false)))
        .subscribe({
          next: () => {
            this.isFav.set(true);
            this.showFavoriteAddedNotice();
          },
          error: () => {}
        });
    }
  }

  closeLoginModal(): void {
    this.showLoginModal.set(false);
  }

  goToLogin(): void {
    this.closeLoginModal();
    this.router.navigate(['/login'], {
      queryParams: { returnUrl: this.router.url }
    });
  }

  onAddClick(): void {
    if (this.addedOk()) return;
    if (!this.ensureAuthenticated('cart')) return;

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
    if (!this.ensureAuthenticated('cart')) return;

    const p = this.product();
    if (!p) return;
    this.cartStore.add(p, 1, size);
    this.addedOk.set(true);
    this.clearAddToCartTimeout();
    this.addToCartTimeoutId = window.setTimeout(() => {
      this.addedOk.set(false);
      this.selectedSize.set(null);
      this.addToCartTimeoutId = null;
    }, 2000);
  }

  private ensureAuthenticated(context: AuthModalContext): boolean {
    if (this.auth.isAuthenticated()) return true;

    this.openLoginModal(context);
    return false;
  }

  private openLoginModal(context: AuthModalContext): void {
    this.loginModalContext.set(context);
    this.showLoginModal.set(true);
  }

  private isShoeProduct(product: Product | null): boolean {
    if (!product?.categoryName) return false;

    const categoryName = this.normalizeText(product.categoryName);
    return SHOE_CATEGORY_KEYWORDS.some(keyword => categoryName.includes(keyword));
  }

  private normalizeText(value: string): string {
    return value
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  private showFavoriteAddedNotice(): void {
    this.favoriteNoticeText.set('Producto añadido a favoritos.');
    this.showFavoriteNotice.set(true);
    this.clearFavoriteNoticeTimeout();
    this.favoriteNoticeTimeoutId = window.setTimeout(() => {
      this.showFavoriteNotice.set(false);
      this.favoriteNoticeTimeoutId = null;
    }, 2500);
  }

  private clearFavoriteNoticeTimeout(): void {
    if (this.favoriteNoticeTimeoutId !== null) {
      window.clearTimeout(this.favoriteNoticeTimeoutId);
      this.favoriteNoticeTimeoutId = null;
    }
  }

  private clearAddToCartTimeout(): void {
    if (this.addToCartTimeoutId !== null) {
      window.clearTimeout(this.addToCartTimeoutId);
      this.addToCartTimeoutId = null;
    }
  }

  ngOnDestroy(): void {
    this.clearFavoriteNoticeTimeout();
    this.clearAddToCartTimeout();
    document.body.style.overflow = '';
  }
}
