import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule, CurrencyPipe, UpperCasePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Product, ProductImage } from '../../../../shared/models/product.model';
import { CartStore } from '../../../../core/state/cart.store';

@Component({
  selector: 'app-product-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, CurrencyPipe, UpperCasePipe],
  templateUrl: './product-detail.page.html',
  styleUrl: './product-detail.page.scss',
})
export class ProductDetailPage implements OnInit {
  private route     = inject(ActivatedRoute);
  private http      = inject(HttpClient);
  private cartStore = inject(CartStore);

  product      = signal<Product | null>(null);
  loading      = signal(true);
  selectedSize = signal<string | null>(null);
  showPopover  = signal(false);
  addedOk      = signal(false);
  isFav        = signal(false);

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
    this.http.get<Product>(`http://localhost:8080/api/products/${id}`).subscribe({
      next:  p  => { this.product.set(p); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  getImageSrc(url: string): string {
    if (!url) return '/assets/placeholder.jpg';
    if (url.startsWith('http')) return url;
    return `http://localhost:8080/uploads/${url}`;
  }

  toggleFav(): void {
    this.isFav.update(v => !v);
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

    // ── CartStore.add(product, quantity, size) ────────────
    this.cartStore.add(p, 1, size);

    // Feedback visual verde 2s
    this.addedOk.set(true);
    setTimeout(() => {
      this.addedOk.set(false);
      this.selectedSize.set(null);
    }, 2000);
  }
}