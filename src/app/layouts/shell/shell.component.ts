import {
  Component, inject, signal, computed,
  ViewEncapsulation, OnDestroy, ViewChild, ElementRef
} from '@angular/core';
import { RouterOutlet, RouterLink, Router, NavigationEnd } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { filter } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { CartStore }   from '../../core/state/cart.store';

interface NavSubcategory { label: string; categoryId: number; }
interface NavCategory    { label: string; subcategories: NavSubcategory[]; }

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, FormsModule],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  encapsulation: ViewEncapsulation.None,
})
export class ShellComponent implements OnDestroy {
  auth   = inject(AuthService);
  cart   = inject(CartStore);
  router = inject(Router);

  menuOpen       = signal(false);
  menuClosing    = signal(false);
  searchOpen     = signal(false);
  searchQuery    = '';
  activeCategory = signal<NavCategory | null>(null);
  subVisible     = signal(true);
  currentUrl     = signal(this.router.url);

  year = new Date().getFullYear();

  @ViewChild('searchInput') searchInputRef?: ElementRef<HTMLInputElement>;

  showChrome = computed(() => {
    const url = this.currentUrl();
    return !url.startsWith('/login')
        && !url.startsWith('/register')
        && !url.startsWith('/my/checkout');
  });

  readonly navCategories: NavCategory[] = [
    { label: 'HOMBRE', subcategories: [
      { label: 'CAMISETAS',  categoryId: 1 },
      { label: 'CAMISAS',    categoryId: 3 },
      { label: 'PANTALONES', categoryId: 5 },
      { label: 'ROPA',       categoryId: 4 },
    ]},
    { label: 'MUJER', subcategories: [
      { label: 'CAMISETAS MUJER',  categoryId: 7 },
      { label: 'PANTALONES MUJER', categoryId: 8 },
      { label: 'ROPA MUJER',       categoryId: 6 },
    ]},
    { label: 'NIÑO', subcategories: [
      { label: 'ROPA NIÑO', categoryId: 9 },
    ]},
    { label: 'VER TODO', subcategories: [] },
  ];

  constructor() {
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd)
    ).subscribe((e: any) => {
      this.currentUrl.set(e.urlAfterRedirects);
    });
  }

  toggleMenu() {
    if (this.menuOpen()) {
      this.closeMenu();
    } else {
      this.menuOpen.set(true);
    }
  }

  closeMenu() {
    this.menuClosing.set(true);
    setTimeout(() => {
      this.menuOpen.set(false);
      this.menuClosing.set(false);
      this.activeCategory.set(null);
    }, 200);
  }

  selectCategory(cat: NavCategory) {
    if (cat.subcategories.length === 0) {
      this.closeMenu();
      setTimeout(() => {
        this.router.navigate(['/']);
      }, 200);
      return;
    }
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

  goToSubcategory(sub: NavSubcategory) {
    this.closeMenu();
    setTimeout(() => {
      this.router.navigate(['/'], { queryParams: { categoria: sub.categoryId } });
    }, 200);
  }

  openSearch() {
    this.searchOpen.set(true);
    setTimeout(() => this.searchInputRef?.nativeElement.focus(), 50);
  }

  onSearch() {
    if (this.searchQuery.trim()) {
      this.router.navigate(['/'], { queryParams: { q: this.searchQuery.trim() } });
    }
    this.closeSearch();
  }

  closeSearch() {
    this.searchOpen.set(false);
    this.searchQuery = '';
  }

  logout() {
    this.auth.logout();
    this.closeMenu();
    this.router.navigate(['/login']);
  }

  ngOnDestroy() {
    document.body.style.overflow = '';
  }
}