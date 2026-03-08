import {
  Component, inject, signal, computed,
  ViewEncapsulation, OnDestroy, ViewChild, ElementRef
} from '@angular/core';
import { RouterOutlet, RouterLink, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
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

  menuOpen      = signal(false);
  searchOpen    = signal(false);
  searchQuery   = '';
  activeCategory = signal<NavCategory | null>(null);
  subVisible     = signal(true);

  year = new Date().getFullYear();

  @ViewChild('searchInput') searchInputRef?: ElementRef<HTMLInputElement>;

  // Mostrar chrome (nav/footer) en todas las rutas excepto login/register
  showChrome = computed(() => {
    const url = this.router.url;
    return !url.startsWith('/login') && !url.startsWith('/register');
  });

  readonly navCategories: NavCategory[] = [
    { label: 'HOMBRE', subcategories: [
      { label: 'CAMISETAS', categoryId: 1 },
      { label: 'CAMISAS',   categoryId: 3 },
      { label: 'PANTALONES', categoryId: 5 },
      { label: 'ROPA',      categoryId: 4 },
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

  toggleMenu() {
    this.menuOpen.update(v => !v);
    document.body.style.overflow = this.menuOpen() ? 'hidden' : '';
    if (!this.menuOpen()) this.activeCategory.set(null);
  }

  closeMenu() {
    this.menuOpen.set(false);
    this.activeCategory.set(null);
    document.body.style.overflow = '';
  }

  selectCategory(cat: NavCategory) {
    if (cat.subcategories.length === 0) {
      this.router.navigate(['/']);
      this.closeMenu();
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
    this.router.navigate(['/'], { queryParams: { categoria: sub.categoryId } });
    this.closeMenu();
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