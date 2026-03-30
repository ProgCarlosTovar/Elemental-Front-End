import { Component, inject, signal, computed, OnInit } from '@angular/core';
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
  loading     = signal(true);
  error       = signal<string | null>(null);

  filtered = computed(() => {
    const cat = this.selectedCat();
    return cat
      ? this.products().filter(p => p.categoryId === cat)
      : this.products();
  });

  ngOnInit() {
    this.title.setTitle('Elemental');

    this.route.queryParams.subscribe(params => {
      const cat = params['categoria'];
      const catNum = cat ? +cat : Number.NaN;
      this.selectedCat.set(Number.isFinite(catNum) ? catNum : null);
    });

    this.categoryApi.getAll().subscribe(c => this.categories.set(c));
    this.productApi.getAll().subscribe({
      next:  p  => { this.products.set(p); this.loading.set(false); },
      error: () => { this.error.set('Error cargando productos'); this.loading.set(false); },
    });
  }

  selectCat(id: number | null) {
    this.selectedCat.set(id);
    this.router.navigate([], {
      queryParams: id ? { categoria: id } : {},
      replaceUrl: true,
    });
  }

  goToProduct(id: number) {
    this.router.navigate(['/products', id]);
  }

  getImageSrc(url: string | undefined): string {
    if (!url) return '';
    if (url.startsWith('http')) return url;
    return `${environment.apiUrl}/uploads/${url}`;
  }
}