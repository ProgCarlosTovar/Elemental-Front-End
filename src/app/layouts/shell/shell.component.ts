import {
  Component, inject, signal, computed,
  ViewEncapsulation, OnInit, OnDestroy, ViewChild, ElementRef, HostListener
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterOutlet, RouterLink, Router, NavigationEnd } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { catchError, debounceTime, distinctUntilChanged, filter, of, Subject, switchMap, takeUntil } from 'rxjs';
import { AuthService }   from '../../core/auth/auth.service';
import { CartStore }     from '../../core/state/cart.store';
import { CategoryApi }   from '../../core/api/category.api';
import { ProductApi }    from '../../core/api/product.api';
import { Category, Product }      from '../../shared/models/product.model';
import { environment } from '../../../environments/environment';

interface NavSubcategory {
  label: string;
  categoryId: number;
}

interface NavCategory {
  label: string;
  categoryId: number;
  subcategories: NavSubcategory[];
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, FormsModule, DecimalPipe],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  encapsulation: ViewEncapsulation.None,
})
export class ShellComponent implements OnInit, OnDestroy {
  auth        = inject(AuthService);
  cart        = inject(CartStore);
  router      = inject(Router);
  categoryApi = inject(CategoryApi);
  productApi  = inject(ProductApi);

  menuOpen       = signal(false);
  menuClosing    = signal(false);
  searchOpen     = signal(false);
  searchLoading  = signal(false);
  searchSuggestions = signal<Product[]>([]);
  searchQuery    = '';
  activeCategory = signal<NavCategory | null>(null);
  subVisible     = signal(true);
  currentUrl     = signal(this.router.url);
  navCategories  = signal<NavCategory[]>([]);

  year = new Date().getFullYear();
  private readonly destroy$ = new Subject<void>();
  private readonly searchTerms$ = new Subject<string>();
  private suppressDocumentClose = false;

  @ViewChild('searchInput') searchInputRef?: ElementRef<HTMLInputElement>;
  @ViewChild('searchArea') searchAreaRef?: ElementRef<HTMLElement>;

  showChrome = computed(() => {
    const url = this.currentUrl();
    return !url.startsWith('/login')
        && !url.startsWith('/register')
        && !url.startsWith('/my/checkout');
  });

  constructor() {
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd)
    ).subscribe((e: any) => {
      this.currentUrl.set(e.urlAfterRedirects);
      this.syncSearchFromUrl(e.urlAfterRedirects);
    });
  }

  ngOnInit(): void {
    this.loadNavCategories();
    this.syncSearchFromUrl(this.router.url);

    this.searchTerms$
      .pipe(
        debounceTime(180),
        distinctUntilChanged(),
        switchMap(term => {
          const query = term.trim();
          if (query.length < 2) {
            this.searchLoading.set(false);
            return of([]);
          }

          this.searchLoading.set(true);
          return this.productApi.search(query, 6).pipe(
            catchError(() => of([]))
          );
        }),
        takeUntil(this.destroy$)
      )
      .subscribe(results => {
        this.searchSuggestions.set(results);
        this.searchLoading.set(false);
      });
  }

  private loadNavCategories(): void {
    this.categoryApi.getAll().subscribe(categories => {
      const parents = categories.filter(c => !c.parentId);

      const nav: NavCategory[] = parents.map(parent => ({
        label:      parent.name.toUpperCase(),
        categoryId: parent.id,
        subcategories: categories
          .filter(c => c.parentId === parent.id)
          .map(sub => ({
            label:      sub.name.toUpperCase(),
            categoryId: sub.id,
          })),
      }));

      // Añadir VER TODO al final
      nav.push({ label: 'VER TODO', categoryId: 0, subcategories: [] });

      this.navCategories.set(nav);
    });
  }

  toggleMenu(): void {
    if (this.menuOpen()) {
      this.closeMenu();
    } else {
      this.menuOpen.set(true);
    }
  }

  closeMenu(): void {
    this.menuClosing.set(true);
    setTimeout(() => {
      this.menuOpen.set(false);
      this.menuClosing.set(false);
      this.activeCategory.set(null);
    }, 200);
  }

  selectCategory(cat: NavCategory): void {
    // VER TODO — navegar sin filtro
    if (cat.categoryId === 0) {
      this.closeMenu();
      setTimeout(() => this.router.navigate(['/']), 200);
      return;
    }

    // Sin subcategorías — navegar directo a la categoría padre
    if (cat.subcategories.length === 0) {
      this.closeMenu();
      setTimeout(() => {
        this.router.navigate(['/'], { queryParams: { categoria: cat.categoryId } });
      }, 200);
      return;
    }

    // Con subcategorías — mostrar el panel de subcategorías
    if (this.activeCategory()) {
      this.subVisible.set(false);
      setTimeout(() => {
        this.activeCategory.set(cat);
        this.subVisible.set(true);
      }, 180);
    } else {
      this.activeCategory.set(cat);
      this.subVisible.set(true);
    }
  }

  goToSubcategory(sub: NavSubcategory): void {
    this.closeMenu();
    setTimeout(() => {
      this.router.navigate(['/'], { queryParams: { categoria: sub.categoryId } });
    }, 200);
  }

  openSearch(): void {
    this.suppressDocumentClose = true;
    this.searchOpen.set(true);
    this.syncSearchFromUrl(this.router.url);

    if (this.searchQuery.trim().length >= 2) {
      this.searchTerms$.next(this.searchQuery);
    }

    setTimeout(() => {
      this.suppressDocumentClose = false;
      this.searchInputRef?.nativeElement.focus();
    }, 50);
  }

  onSearch(): void {
    this.navigateToCatalogSearch(this.searchQuery);
  }

  onSearchInput(value: string): void {
    this.searchQuery = value;
    this.searchTerms$.next(value);
  }

  selectSuggestion(product: Product): void {
    this.closeSearch(false);
    this.navigateWithRefreshIfNeeded(this.router.createUrlTree(['/products', product.id]));
  }

  closeSearch(restoreFromUrl = true): void {
    this.searchOpen.set(false);
    this.searchLoading.set(false);
    this.searchSuggestions.set([]);
    if (restoreFromUrl) {
      this.syncSearchFromUrl(this.router.url);
    }
  }

  logout(): void {
    this.auth.logout();
    this.closeMenu();
    this.router.navigate(['/login']);
  }

  getImageSrc(url: string | undefined): string {
    if (!url) return '';
    if (url.startsWith('http')) return url;
    return `${environment.apiUrl}/uploads/${url}`;
  }

  private navigateToCatalogSearch(rawQuery: string): void {
    const query = rawQuery.trim();
    const urlTree = this.router.createUrlTree(['/'], {
      queryParams: query ? { q: query } : {},
    });

    this.closeSearch(false);
    this.navigateWithRefreshIfNeeded(urlTree);
  }

  private navigateWithRefreshIfNeeded(urlTree: ReturnType<Router['createUrlTree']>): void {
    if (this.shouldForceReloadNavigation()) {
      window.location.assign(this.router.serializeUrl(urlTree));
      return;
    }

    void this.router.navigateByUrl(urlTree);
  }

  private shouldForceReloadNavigation(): boolean {
    const currentUrl = this.currentUrl();
    return currentUrl.startsWith('/my/orders');
  }

  private syncSearchFromUrl(url: string): void {
    const parsed = this.router.parseUrl(url);
    this.searchQuery = String(parsed.queryParams['q'] ?? '').trim();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.searchOpen() || this.suppressDocumentClose) {
      return;
    }

    const target = event.target as Node | null;
    if (target && this.searchAreaRef?.nativeElement.contains(target)) {
      return;
    }

    this.closeSearch();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    document.body.style.overflow = '';
  }
}
