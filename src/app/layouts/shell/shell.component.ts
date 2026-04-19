import {
  Component, inject, signal, computed,
  ViewEncapsulation, OnInit, OnDestroy, ViewChild, ElementRef
} from '@angular/core';
import { RouterOutlet, RouterLink, Router, NavigationEnd } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { filter } from 'rxjs';
import { AuthService }   from '../../core/auth/auth.service';
import { CartStore }     from '../../core/state/cart.store';
import { CategoryApi }   from '../../core/api/category.api';
import { Category }      from '../../shared/models/product.model';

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
  imports: [RouterOutlet, RouterLink, FormsModule],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  encapsulation: ViewEncapsulation.None,
})
export class ShellComponent implements OnInit, OnDestroy {
  auth        = inject(AuthService);
  cart        = inject(CartStore);
  router      = inject(Router);
  categoryApi = inject(CategoryApi);

  menuOpen       = signal(false);
  menuClosing    = signal(false);
  searchOpen     = signal(false);
  searchQuery    = '';
  activeCategory = signal<NavCategory | null>(null);
  subVisible     = signal(true);
  currentUrl     = signal(this.router.url);
  navCategories  = signal<NavCategory[]>([]);

  year = new Date().getFullYear();

  @ViewChild('searchInput') searchInputRef?: ElementRef<HTMLInputElement>;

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
    });
  }

  ngOnInit(): void {
    this.loadNavCategories();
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
    this.searchOpen.set(true);
    setTimeout(() => this.searchInputRef?.nativeElement.focus(), 50);
  }

  onSearch(): void {
    if (this.searchQuery.trim()) {
      this.router.navigate(['/'], { queryParams: { q: this.searchQuery.trim() } });
    }
    this.closeSearch();
  }

  closeSearch(): void {
    this.searchOpen.set(false);
    this.searchQuery = '';
  }

  logout(): void {
    this.auth.logout();
    this.closeMenu();
    this.router.navigate(['/login']);
  }

  ngOnDestroy(): void {
    document.body.style.overflow = '';
  }
}