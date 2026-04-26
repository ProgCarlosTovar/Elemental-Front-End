import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ProductApi } from '../../../../core/api/product.api';
import { CategoryApi } from '../../../../core/api/category.api';
import { Product, Category, ProductImage } from '../../../../shared/models/product.model';
import { environment } from '../../../../../environments/environment';

const API = environment.apiUrl;

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, DecimalPipe],
  templateUrl: './admin-products.page.html',
  styleUrl: './admin-products.page.scss',
})
export class AdminProductsPage implements OnInit {
  private readonly productApi  = inject(ProductApi);
  private readonly categoryApi = inject(CategoryApi);
  private readonly fb          = inject(FormBuilder);
  private readonly http        = inject(HttpClient);

  products          = signal<Product[]>([]);
  categories        = signal<Category[]>([]);
  loading           = signal(true);
  error             = signal<string | null>(null);
  showForm          = signal(false);
  editing           = signal<Product | null>(null);
  saving            = signal(false);
  saveError         = signal<string | null>(null);
  uploading         = signal(false);
  search            = signal('');
  categoryFilter    = signal('');
  viewMode          = signal<'grid' | 'list'>('grid');
  expandedProductId = signal<number | null>(null);
  pendingDeleteId   = signal<number | null>(null);

  private dragSrcProductId: number | null = null;
  private dragSrcIndex: number | null     = null;

  filtered = computed(() => {
    const q   = this.search().toLowerCase().trim();
    const cat = this.categoryFilter();
    return this.products().filter(p => {
      const matchQ   = !q || p.name.toLowerCase().includes(q);
      const matchCat = !cat || (p.categoryName ?? '') === cat;
      return matchQ && matchCat;
    });
  });

  form = this.fb.group({
    name:       ['', Validators.required],
    categoryId: ['', Validators.required],
    description: [''],
    price:      [0, [Validators.required, Validators.min(0)]],
    stock:      [0, [Validators.required, Validators.min(0)]],
  });

  ngOnInit(): void {
    this.load();
    this.categoryApi.getAll().subscribe((c: Category[]) => this.categories.set(c));
  }

  load(): void {
    this.loading.set(true);
    this.productApi.getAll().subscribe({
      next:  (p: Product[]) => { this.products.set(p); this.loading.set(false); },
      error: () => { this.error.set('Error cargando productos'); this.loading.set(false); },
    });
  }

  toggleGallery(productId: number): void {
    this.expandedProductId.set(this.expandedProductId() === productId ? null : productId);
  }

  triggerUpload(p: Product): void {
    const el = document.getElementById('upload-' + p.id) as HTMLInputElement;
    if (el) { el.value = ''; el.click(); }
  }

  onFileSelected(event: Event, product: Product): void {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;

    const files = Array.from(input.files);
    this.uploading.set(true);

    const uploadNext = (index: number): void => {
      if (index >= files.length) {
        this.uploading.set(false);
        input.value = '';
        return;
      }
      const formData = new FormData();
      formData.append('file', files[index]);
      this.http.post<ProductImage>(`${API}/api/admin/products/${product.id}/images`, formData).subscribe({
        next: (img: ProductImage) => {
          this.products.update(list => list.map(p =>
            p.id === product.id
              ? {
                  ...p,
                  imageUrl: p.imageUrl || img.imageUrl,
                  images: [...(p.images ?? []), img]
                }
              : p
          ));
          uploadNext(index + 1);
        },
        error: () => {
          this.uploading.set(false);
          this.error.set(`Error al subir imagen ${index + 1} de ${files.length}`);
        },
      });
    };

    uploadNext(0);
  }

  deleteImage(product: Product, img: ProductImage): void {
    if (!confirm('¿Eliminar esta imagen?')) return;
    this.http.delete(`${API}/api/admin/products/${product.id}/images/${img.id}`).subscribe({
      next: () => this.products.update(list => list.map(p =>
        p.id === product.id
          ? {
              ...p,
              images: (p.images ?? []).filter((i: ProductImage) => i.id !== img.id),
              imageUrl: (p.images ?? []).filter((i: ProductImage) => i.id !== img.id)[0]?.imageUrl
            }
          : p
      )),
      error: () => this.error.set('Error al eliminar la imagen'),
    });
  }

  onDragStart(productId: number, index: number): void {
    this.dragSrcProductId = productId;
    this.dragSrcIndex     = index;
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
  }

  onDrop(event: DragEvent, product: Product, dropIndex: number): void {
    event.preventDefault();
    if (this.dragSrcProductId !== product.id || this.dragSrcIndex === null) return;
    if (this.dragSrcIndex === dropIndex) return;

    const images = [...(product.images ?? [])];
    const [moved] = images.splice(this.dragSrcIndex, 1);
    images.splice(dropIndex, 0, moved);

    this.products.update(list => list.map(p =>
      p.id === product.id ? { ...p, images, imageUrl: images[0]?.imageUrl } : p
    ));

    const orderedIds = images.map(i => i.id);
    this.http.patch(`${API}/api/admin/products/${product.id}/images/reorder`, orderedIds).subscribe({
      error: () => this.error.set('Error al reordenar imágenes'),
    });

    this.dragSrcIndex     = null;
    this.dragSrcProductId = null;
  }

  openForm(): void  { this.editing.set(null); this.form.reset({ stock: 0, price: 0 }); this.showForm.set(true); }
  closeForm(): void { this.showForm.set(false); this.saveError.set(null); }

  editProduct(p: Product): void {
    this.editing.set(p);
    this.form.patchValue({
      name: p.name,
      categoryId: p.categoryId != null ? String(p.categoryId) : '',
      description: p.description ?? '',
      price: p.price,
      stock: p.stock,
    });
    this.showForm.set(true);
  }

  save(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    this.saveError.set(null);
    const v = this.form.value;
    const data: Partial<Product> = {
      name:       v.name ?? undefined,
      categoryId: Number(v.categoryId),
      description: v.description ?? undefined,
      price:      v.price ?? undefined,
      stock:      v.stock ?? undefined,
    };
    const req = this.editing() ? this.productApi.update(this.editing()!.id, data) : this.productApi.create(data);
    req.subscribe({
      next:  () => { this.saving.set(false); this.closeForm(); this.load(); },
      error: (e: unknown) => {
        this.saving.set(false);
        this.saveError.set(this.getErrorMessage(e) ?? 'Error al guardar');
      },
    });
  }

  deleteProduct(id: number): void { this.pendingDeleteId.set(id); }

  confirmDelete(): void {
    const id = this.pendingDeleteId();
    if (id === null) return;
    this.pendingDeleteId.set(null);
    this.productApi.delete(id).subscribe({
      next:  () => this.load(),
      error: () => this.error.set('Error al eliminar'),
    });
  }

  cancelDelete(): void { this.pendingDeleteId.set(null); }

  onSearchInput(event: Event): void {
    this.search.set(this.inputValue(event));
  }

  onCategoryFilterChange(event: Event): void {
    this.categoryFilter.set(this.inputValue(event));
  }

  private getErrorMessage(error: unknown): string | null {
    if (typeof error !== 'object' || error === null || !('error' in error)) return null;
    const response = error as { error?: { message?: unknown } };
    return typeof response.error?.message === 'string' ? response.error.message : null;
  }

  private inputValue(event: Event): string {
    const target = event.target;
    return target instanceof HTMLInputElement || target instanceof HTMLSelectElement
      ? target.value
      : '';
  }
}
