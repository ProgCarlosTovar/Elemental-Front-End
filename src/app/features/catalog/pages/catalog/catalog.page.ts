import { Component, inject, signal, computed, OnInit, OnDestroy, HostListener } from '@angular/core';
import { CommonModule, UpperCasePipe, DecimalPipe } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { Router, ActivatedRoute } from '@angular/router';
import { ProductApi } from '../../../../core/api/product.api';
import { CategoryApi } from '../../../../core/api/category.api';
import { Product, Category } from '../../../../shared/models/product.model';
import { environment } from '../../../../../environments/environment';
import { Subject, of } from 'rxjs';
import { catchError, distinctUntilChanged, map, switchMap, takeUntil, tap } from 'rxjs/operators';

@Component({
  standalone: true,
  imports: [CommonModule, UpperCasePipe, DecimalPipe],
  templateUrl: './catalog.page.html',
  styleUrl: './catalog.page.scss',
})
export class CatalogPage implements OnInit, OnDestroy {
  private readonly productApi  = inject(ProductApi);
  private readonly categoryApi = inject(CategoryApi);
  private readonly router      = inject(Router);
  private readonly route       = inject(ActivatedRoute);
  private readonly title       = inject(Title);
  private readonly destroy$    = new Subject<void>();

  products    = signal<Product[]>([]);
  categories  = signal<Category[]>([]);
  selectedCat = signal<number | null>(null);
  searchQuery = signal('');
  loading     = signal(true);
  error       = signal<string | null>(null);
  sidebarVisible = signal(true);

  private lastScrollY = 0;

  // Categorías visibles en el sidebar según la selección actual
  sidebarCategories = computed(() => {
    const cat        = this.selectedCat();
    const allCats    = this.categories();

    // Sin selección → mostrar solo categorías raíz
    if (!cat) {
      return allCats.filter(c => !c.parentId);
    }

    // Si la categoría seleccionada tiene hijos → mostrar esos hijos
    const children = allCats.filter(c => c.parentId === cat);
    if (children.length > 0) {
      return children;
    }

    // Si es una subcategoría → mostrar sus hermanas (mismo padre)
    const current = allCats.find(c => c.id === cat);
    if (current?.parentId) {
      return allCats.filter(c => c.parentId === current.parentId);
    }

    return [];
  });

  // Productos filtrados incluyendo los de subcategorías del padre seleccionado
  filtered = computed(() => {
    const cat     = this.selectedCat();
    const allCats = this.categories();

    if (!cat) return this.products();

    const childIds = allCats
      .filter(c => c.parentId === cat)
      .map(c => c.id);

    const validIds = new Set([cat, ...childIds]);

    return this.products().filter(p => p.categoryId != null && validIds.has(p.categoryId));
  });

  hasSearch = computed(() => this.searchQuery().length > 0);

  ngOnInit(): void {
    this.title.setTitle('Elemental');

    this.route.queryParamMap
      .pipe(
        map(params => {
          const cat = params.get('categoria');
          const catNum = cat ? Number(cat) : Number.NaN;
          const query = (params.get('q') ?? '').trim();

          return {
            selectedCat: Number.isFinite(catNum) ? catNum : null,
            query,
          };
        }),
        tap(({ selectedCat, query }) => {
          this.selectedCat.set(selectedCat);
          this.searchQuery.set(query);
          this.title.setTitle(query ? `Resultados para "${query}" | Elemental` : 'Elemental');
        }),
        map(({ query }) => query),
        distinctUntilChanged(),
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap(query =>
          this.getProductsRequest(query).pipe(
            catchError(() => {
              this.error.set('Error cargando productos');
              this.loading.set(false);
              return of<Product[]>([]);
            })
          )
        ),
        takeUntil(this.destroy$)
      )
      .subscribe(products => {
        this.products.set(products);
        this.loading.set(false);
      });

    this.categoryApi.getAll()
      .pipe(takeUntil(this.destroy$))
      .subscribe(c => this.categories.set(c));
  }

  reloadProducts(): void {
    this.loading.set(true);
    this.error.set(null);

    this.getProductsRequest(this.searchQuery())
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: products => {
          this.products.set(products);
          this.loading.set(false);
        },
        error: () => {
          this.error.set('Error cargando productos');
          this.loading.set(false);
        }
      });
  }

  @HostListener('window:scroll')
  onScroll(): void {
    const currentY = window.scrollY;
    const delta    = currentY - this.lastScrollY;

    if (delta > 8) {
      this.sidebarVisible.set(false);
    } else if (delta < -8) {
      this.sidebarVisible.set(true);
    }

    this.lastScrollY = currentY;
  }

  selectCat(id: number | null): void {
    this.selectedCat.set(id);
    const queryParams: Record<string, string | number> = {};
    const currentQuery = this.searchQuery().trim();

    if (id) {
      queryParams['categoria'] = id;
    }
    if (currentQuery) {
      queryParams['q'] = currentQuery;
    }

    this.router.navigate([], {
      queryParams,
      replaceUrl: true,
    });
  }

  goToProduct(id: number): void {
    this.router.navigate(['/products', id]);
  }

  getImageSrc(url: string | undefined): string {
    if (!url) return '';
    if (url.startsWith('http')) return url;
    return `${environment.apiUrl}/uploads/${url}`;
  }

  private getProductsRequest(query: string) {
    return query ? this.productApi.search(query) : this.productApi.getAll();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
