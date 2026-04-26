import { Component, OnDestroy, OnInit, signal, computed, inject, HostListener } from '@angular/core';
import { CommonModule, CurrencyPipe, UpperCasePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Product, ProductImage } from '../../../../shared/models/product.model';
import { CartStore } from '../../../../core/state/cart.store';
import { FavoriteApi } from '../../../../core/api/favorite.api';
import { AuthService } from '../../../../core/auth/auth.service';
import { ProductApi } from '../../../../core/api/product.api';
import { environment } from '../../../../../environments/environment';
import { EMPTY, Subject, of } from 'rxjs';
import { catchError, distinctUntilChanged, finalize, map, switchMap, takeUntil, tap } from 'rxjs/operators';

type AuthModalContext = 'favorite' | 'cart';

const CLOTHING_SIZES = ['XS', 'S', 'M', 'L', 'XL'];
const SHOE_SIZES = Array.from({ length: 8 }, (_, index) => String(index + 37));
const SHOE_CATEGORY_KEYWORDS = ['zapato', 'calzado', 'zapatilla', 'bota', 'botin'];
const RECOMMENDATION_LIMIT = 12;

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink, CurrencyPipe, UpperCasePipe],
  templateUrl: './product-detail.page.html',
  styleUrl: './product-detail.page.scss',
})
export class ProductDetailPage implements OnInit, OnDestroy {
  private readonly route       = inject(ActivatedRoute);
  private readonly router      = inject(Router);
  private readonly productApi  = inject(ProductApi);
  private readonly cartStore   = inject(CartStore);
  private readonly favoriteApi = inject(FavoriteApi);
  private readonly auth        = inject(AuthService);
  private readonly destroy$    = new Subject<void>();
  private favoriteNoticeTimeoutId: number | null = null;
  private addToCartTimeoutId: number | null = null;

  product            = signal<Product | null>(null);
  recommendations    = signal<Product[]>([]);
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
    this.route.paramMap
      .pipe(
        map(params => Number(params.get('id'))),
        distinctUntilChanged(),
        tap(() => {
          this.loading.set(true);
          this.product.set(null);
          this.recommendations.set([]);
          this.selectedSize.set(null);
          this.addedOk.set(false);
          this.showPopover.set(false);
          this.isFav.set(false);
        }),
        switchMap(id => {
          if (!Number.isFinite(id)) {
            this.loading.set(false);
            return EMPTY;
          }

          return this.productApi.getById(id).pipe(
            switchMap(product =>
              this.productApi.getAll().pipe(
                map(products => ({
                  product,
                  recommendations: this.pickRandomRecommendations(products, product),
                })),
                catchError(() => of({ product, recommendations: [] }))
              )
            ),
            catchError(() => {
              this.loading.set(false);
              return EMPTY;
            })
          );
        }),
        takeUntil(this.destroy$)
      )
      .subscribe(({ product, recommendations }) => {
        this.product.set(product);
        this.recommendations.set(recommendations);
        this.loading.set(false);
        this.loadFavoriteState(product.id);
      });
  }

  getImageSrc(url: string): string {
    if (!url) return '/assets/placeholder.jpg';
    if (url.startsWith('http')) return url;
    return `${environment.apiUrl}/uploads/${url}`;
  }

  goToRecommendedProduct(id: number): void {
    this.router.navigate(['/products', id]);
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

  private loadFavoriteState(productId: number): void {
    if (!this.auth.isAuthenticated()) return;

    this.favoriteApi.getMyFavoriteIds()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: ids => this.isFav.set(ids.includes(productId)),
        error: () => {}
      });
  }

  private pickRandomRecommendations(products: Product[], currentProduct: Product): Product[] {
    const candidates = products.filter(product => product.id !== currentProduct.id);
    const differentCategories = candidates.filter(
      product => product.categoryId !== currentProduct.categoryId
    );
    const sameCategory = candidates.filter(
      product => product.categoryId === currentProduct.categoryId
    );

    return [
      ...this.shuffleProducts(differentCategories),
      ...this.shuffleProducts(sameCategory),
    ].slice(0, RECOMMENDATION_LIMIT);
  }

  private shuffleProducts(products: Product[]): Product[] {
    return [...products]
      .map(product => ({ product, sort: Math.random() }))
      .sort((a, b) => a.sort - b.sort)
      .map(({ product }) => product);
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
    this.destroy$.next();
    this.destroy$.complete();
    this.clearFavoriteNoticeTimeout();
    this.clearAddToCartTimeout();
    document.body.style.overflow = '';
  }
}
