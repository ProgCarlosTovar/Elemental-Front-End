import { Component, inject, signal, computed, OnInit, HostListener } from '@angular/core';
import { CommonModule, UpperCasePipe, DecimalPipe } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { Router, ActivatedRoute } from '@angular/router';
import { ProductApi } from '../../../../core/api/product.api';
import { CategoryApi } from '../../../../core/api/category.api';
import { Product, Category } from '../../../../shared/models/product.model';
import { environment } from '../../../../../environments/environment';

@Component({
  standalone: true,
  imports: [CommonModule, UpperCasePipe, DecimalPipe],
  templateUrl: './catalog.page.html',
  styleUrl: './catalog.page.scss',
})
export class CatalogPage implements OnInit {
  private readonly productApi  = inject(ProductApi);
  private readonly categoryApi = inject(CategoryApi);
  private readonly router      = inject(Router);
  private readonly route       = inject(ActivatedRoute);
  private readonly title       = inject(Title);

  products    = signal<Product[]>([]);
  categories  = signal<Category[]>([]);
  selectedCat = signal<number | null>(null);
  searchQuery = signal('');
  loading     = signal(true);
  error       = signal<string | null>(null);
  sidebarVisible = signal(true);

  private lastScrollY = 0;
  private lastLoadedQuery: string | null = null;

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

    this.route.queryParams.subscribe(params => {
      const cat    = params['categoria'];
      const catNum = cat ? +cat : Number.NaN;
      const query = String(params['q'] ?? '').trim();

      this.selectedCat.set(Number.isFinite(catNum) ? catNum : null);
      this.searchQuery.set(query);

      if (query !== this.lastLoadedQuery) {
        this.lastLoadedQuery = query;
        this.loadProducts(query);
      }

      this.title.setTitle(
        query ? `Resultados para "${query}" | Elemental` : 'Elemental'
      );
    });

    this.categoryApi.getAll().subscribe(c => this.categories.set(c));
  }

  private loadProducts(query: string): void {
    this.loading.set(true);
    this.error.set(null);

    const request$ = query
      ? this.productApi.search(query)
      : this.productApi.getAll();

    request$.subscribe({
      next: products => {
        this.products.set(products);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Error cargando productos');
        this.loading.set(false);
      },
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
}
