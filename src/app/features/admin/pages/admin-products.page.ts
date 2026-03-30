import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ProductApi } from '../../../core/api/product.api';
import { CategoryApi } from '../../../core/api/category.api';
import { Product, Category, ProductImage } from '../../../shared/models/product.model';
import { environment } from '../../../../environments/environment';

const API = environment.apiUrl;

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, DecimalPipe],
  template: `
    <div class="pg">

      <!-- Header -->
      <div class="pg__head">
        <div>
          <h1 class="pg__title">Productos</h1>
          <p class="pg__subtitle">{{ filtered().length }} de {{ products().length }} productos</p>
        </div>
        <button class="btn-primary" (click)="openForm()">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          Nuevo producto
        </button>
      </div>

      <!-- Barra de búsqueda -->
      <div class="pg__toolbar">
        <div class="search-wrap">
          <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
          </svg>
          <input class="search-input" type="text" placeholder="Buscar por nombre..."
            [value]="search()"
            (input)="search.set($any($event.target).value)" />
        </div>
      </div>

      @if (error()) {
        <div class="alert-err">{{ error() }}</div>
      }

      @if (loading()) {
        <div class="spinner-wrap"><div class="spinner"></div></div>
      }

      @if (!loading()) {
        <div class="tbl-wrap">
          <table class="tbl">
            <thead>
              <tr>
                <th class="tbl__th tbl__th--img">Imágenes</th>
                <th class="tbl__th">Nombre</th>
                <th class="tbl__th">Categoría</th>
                <th class="tbl__th tbl__th--num">Precio</th>
                <th class="tbl__th tbl__th--num">Stock</th>
                <th class="tbl__th tbl__th--actions"></th>
              </tr>
            </thead>
            <tbody>
              @for (p of filtered(); track p.id) {
                <tr class="tbl__tr">
                  <td class="tbl__td tbl__td--img">
                    <div class="thumb-row">
                      @for (img of (p.images ?? []); track img.id) {
                        <div class="thumb">
                          <img [src]="img.imageUrl" [alt]="p.name">
                          <button class="thumb__del" (click)="deleteImage(p, img)" title="Eliminar imagen">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="8" height="8">
                              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                            </svg>
                          </button>
                        </div>
                      }
                      <button class="thumb__add" (click)="triggerUpload(p)" title="Añadir imagen">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
                          <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                        </svg>
                      </button>
                      <input type="file" accept="image/*"
                        [id]="'upload-' + p.id"
                        style="display:none"
                        (change)="onFileSelected($event, p)">
                    </div>
                  </td>
                  <td class="tbl__td tbl__td--name">{{ p.name }}</td>
                  <td class="tbl__td tbl__td--muted">{{ p.categoryName ?? '—' }}</td>
                  <td class="tbl__td tbl__td--num">{{ p.price | number:'1.2-2' }} €</td>
                  <td class="tbl__td tbl__td--num">
                    <span [class.stock-zero]="p.stock === 0">{{ p.stock }}</span>
                  </td>
                  <td class="tbl__td tbl__td--actions">
                    <button class="act-btn act-btn--edit" (click)="editProduct(p)" title="Editar">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                        <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
                        <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
                      </svg>
                    </button>
                    <button class="act-btn act-btn--del" (click)="deleteProduct(p.id)" title="Eliminar">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                        <polyline points="3 6 5 6 21 6"/>
                        <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>
                        <path d="M10 11v6M14 11v6"/>
                        <path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/>
                      </svg>
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="tbl__empty">
                    @if (search()) { Sin resultados para "{{ search() }}" }
                    @else { No hay productos. Crea el primero. }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      @if (uploading()) {
        <div class="toast">
          <div class="toast__spinner"></div>
          Subiendo imagen...
        </div>
      }

      <!-- MODAL -->
      @if (showForm()) {
        <div class="modal-backdrop" (click)="closeForm()">
          <div class="modal" (click)="$event.stopPropagation()">
            <div class="modal__header">
              <div>
                <h2 class="modal__title">{{ editing() ? 'Editar producto' : 'Nuevo producto' }}</h2>
                @if (editing()) { <p class="modal__subtitle">ID #{{ editing()!.id }}</p> }
              </div>
              <button class="modal__close" (click)="closeForm()">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="16" height="16">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
            <form [formGroup]="form" (ngSubmit)="save()" class="modal__body" novalidate>
              <div class="field">
                <label class="field__label">Nombre</label>
                <input class="field__input" formControlName="name" placeholder="Nombre del producto" />
              </div>
              <div class="field">
                <label class="field__label">Categoría</label>
                <select class="field__select" formControlName="categoryId">
                  <option value="">Seleccionar categoría...</option>
                  @for (c of categories(); track c.id) {
                    <option [value]="c.id">{{ c.name }}</option>
                  }
                </select>
              </div>
              <div class="field-row">
                <div class="field">
                  <label class="field__label">Precio (€)</label>
                  <input class="field__input" formControlName="price" type="number" step="0.01" placeholder="0.00" />
                </div>
                <div class="field">
                  <label class="field__label">Stock</label>
                  <input class="field__input" formControlName="stock" type="number" placeholder="0" />
                </div>
              </div>
              @if (saveError()) { <div class="alert-err">{{ saveError() }}</div> }
              <div class="modal__footer">
                <button class="btn-ghost" type="button" (click)="closeForm()">Cancelar</button>
                <button class="btn-primary" type="submit" [disabled]="saving()">
                  @if (saving()) { <span class="btn-spinner"></span> Guardando... }
                  @else { {{ editing() ? 'Guardar cambios' : 'Crear producto' }} }
                </button>
              </div>
            </form>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .pg {
      &__head { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 24px; gap: 16px; }
      &__title { font-size: 20px; font-weight: 600; letter-spacing: -0.02em; text-transform: none; color: #111; margin: 0 0 4px; }
      &__subtitle { font-size: 12px; color: #71717a; margin: 0; }
      &__toolbar { margin-bottom: 20px; }
    }
    .search-wrap { position: relative; max-width: 380px; }
    .search-icon { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); width: 14px; height: 14px; color: #a1a1aa; pointer-events: none; }
    .search-input {
      width: 100%; padding: 9px 14px 9px 36px; border: 1px solid #e4e4e7; background: #fff;
      font-size: 12px; color: #111; outline: none; font-family: inherit; transition: border-color 0.2s;
      &::placeholder { color: #a1a1aa; } &:focus { border-color: #111; }
    }
    .btn-primary {
      display: inline-flex; align-items: center; gap: 7px; padding: 9px 18px; background: #111;
      color: #fff; border: none; font-size: 12px; font-weight: 500; cursor: pointer; font-family: inherit;
      transition: background 0.2s; flex-shrink: 0;
      &:hover:not(:disabled) { background: #333; } &:disabled { opacity: 0.5; cursor: not-allowed; }
    }
    .btn-ghost {
      display: inline-flex; align-items: center; padding: 9px 18px; background: transparent;
      color: #71717a; border: 1px solid #e4e4e7; font-size: 12px; cursor: pointer; font-family: inherit;
      transition: all 0.2s; &:hover { border-color: #a1a1aa; color: #333; }
    }
    .btn-spinner { width: 11px; height: 11px; border: 1.5px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: spin 0.7s linear infinite; display: inline-block; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .alert-err { background: #fef2f2; border-left: 3px solid #dc2626; color: #b91c1c; padding: 10px 14px; font-size: 12px; margin-bottom: 16px; }
    .spinner-wrap { padding: 64px 0; display: flex; justify-content: center; }
    .spinner { width: 24px; height: 24px; border: 2px solid #e4e4e7; border-top-color: #111; border-radius: 50%; animation: spin 0.7s linear infinite; }
    .tbl-wrap { background: #fff; border: 1px solid #e4e4e7; overflow-x: auto; }
    .tbl { width: 100%; border-collapse: collapse; font-size: 12px; }
    .tbl__th {
      padding: 12px 16px; text-align: left; font-size: 10px; font-weight: 600; letter-spacing: 0.1em;
      text-transform: uppercase; color: #a1a1aa; background: #fafafa; border-bottom: 1px solid #e4e4e7; white-space: nowrap;
      &--img { width: 200px; } &--num { text-align: right; } &--actions { width: 80px; }
    }
    .tbl__tr { border-bottom: 1px solid #f4f4f5; transition: background 0.12s; &:last-child { border-bottom: none; } &:hover { background: #fafafa; } }
    .tbl__td {
      padding: 12px 16px; color: #3f3f46; vertical-align: middle;
      &--name { font-weight: 500; color: #111; } &--muted { color: #a1a1aa; }
      &--num { text-align: right; font-variant-numeric: tabular-nums; } &--actions { text-align: right; }
    }
    .tbl__empty { padding: 48px; text-align: center; color: #a1a1aa; font-size: 12px; }
    .stock-zero { color: #dc2626; font-weight: 600; }
    .thumb-row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
    .thumb {
      position: relative; width: 44px; height: 54px; flex-shrink: 0;
      img { width: 100%; height: 100%; object-fit: cover; display: block; }
      &__del {
        position: absolute; top: -5px; right: -5px; width: 16px; height: 16px; border-radius: 50%;
        background: #dc2626; color: #fff; border: none; cursor: pointer; display: flex;
        align-items: center; justify-content: center; padding: 0; opacity: 0; transition: opacity 0.15s;
      }
      &:hover .thumb__del { opacity: 1; }
      &__add {
        width: 44px; height: 54px; background: #f4f4f5; border: 1px dashed #d4d4d8;
        display: flex; align-items: center; justify-content: center; cursor: pointer;
        color: #a1a1aa; flex-shrink: 0; transition: background 0.15s, color 0.15s;
        &:hover { background: #e4e4e7; color: #111; }
      }
    }
    .act-btn {
      display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 30px;
      background: transparent; border: 1px solid transparent; cursor: pointer; transition: all 0.15s;
      svg { width: 13px; height: 13px; }
      &--edit { color: #71717a; &:hover { background: #f4f4f5; border-color: #d4d4d8; color: #111; } }
      &--del  { color: #d4d4d8; &:hover { background: #fef2f2; border-color: #fca5a5; color: #dc2626; } }
    }
    .toast {
      position: fixed; bottom: 24px; right: 24px; background: #111; color: #fff;
      padding: 12px 18px; font-size: 11px; z-index: 300; display: flex; align-items: center; gap: 10px;
      &__spinner { width: 12px; height: 12px; border: 1.5px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: spin 0.7s linear infinite; }
    }
    .modal-backdrop {
      position: fixed; inset: 0; background: rgba(0,0,0,0.45); z-index: 1000;
      display: flex; align-items: center; justify-content: center; animation: fade-in 0.2s ease;
    }
    @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
    .modal {
      background: #fff; width: 100%; max-width: 500px; border: 1px solid #e4e4e7;
      animation: slide-up 0.22s ease; max-height: 90vh; overflow-y: auto;
      &__header { display: flex; align-items: flex-start; justify-content: space-between; padding: 24px 28px 20px; border-bottom: 1px solid #f4f4f5; }
      &__title { font-size: 14px; font-weight: 600; color: #111; margin: 0 0 4px; letter-spacing: 0; text-transform: none; }
      &__subtitle { font-size: 11px; color: #a1a1aa; margin: 0; }
      &__close { background: transparent; border: none; cursor: pointer; color: #a1a1aa; padding: 2px; &:hover { color: #111; } }
      &__body { padding: 24px 28px; }
      &__footer { display: flex; justify-content: flex-end; gap: 8px; padding-top: 20px; }
    }
    @keyframes slide-up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
    .field {
      margin-bottom: 20px;
      &__label { display: block; font-size: 10px; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase; color: #71717a; margin-bottom: 6px; }
      &__input, &__select {
        width: 100%; padding: 9px 12px; border: 1px solid #e4e4e7; background: #fafafa;
        font-size: 12px; color: #111; outline: none; font-family: inherit; transition: border-color 0.2s;
        &:focus { border-color: #111; background: #fff; } &::placeholder { color: #c4c4c4; }
      }
      &__select { appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%23999'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 12px center; padding-right: 32px; cursor: pointer; }
    }
    .field-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  `]
})
export class AdminProductsPage implements OnInit {
  private readonly productApi  = inject(ProductApi);
  private readonly categoryApi = inject(CategoryApi);
  private readonly fb          = inject(FormBuilder);
  private readonly http        = inject(HttpClient);

  products   = signal<Product[]>([]);
  categories = signal<Category[]>([]);
  loading    = signal(true);
  error      = signal<string | null>(null);
  showForm   = signal(false);
  editing    = signal<Product | null>(null);
  saving     = signal(false);
  saveError  = signal<string | null>(null);
  uploading  = signal(false);
  search     = signal('');

  filtered = computed(() => {
    const q = this.search().toLowerCase().trim();
    return q ? this.products().filter(p => p.name.toLowerCase().includes(q)) : this.products();
  });

  form = this.fb.group({
    name:       ['', Validators.required],
    categoryId: ['', Validators.required],
    price:      [0, [Validators.required, Validators.min(0)]],
    stock:      [0, [Validators.required, Validators.min(0)]],
  });

  ngOnInit(): void {
    this.load();
    this.categoryApi.getAll().subscribe(c => this.categories.set(c));
  }

  load(): void {
    this.loading.set(true);
    this.productApi.getAll().subscribe({
      next:  p  => { this.products.set(p); this.loading.set(false); },
      error: () => { this.error.set('Error cargando productos'); this.loading.set(false); },
    });
  }

  triggerUpload(p: Product): void { document.getElementById('upload-' + p.id)?.click(); }

  onFileSelected(event: Event, product: Product): void {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;
    const formData = new FormData();
    formData.append('file', input.files[0]);
    this.uploading.set(true);
    this.http.post<ProductImage>(`${API}/api/admin/products/${product.id}/images`, formData).subscribe({
      next: img => {
        this.uploading.set(false);
        this.products.update(list => list.map(p => p.id === product.id ? { ...p, images: [...(p.images ?? []), img] } : p));
        input.value = '';
      },
      error: () => { this.uploading.set(false); this.error.set('Error al subir la imagen'); },
    });
  }

  deleteImage(product: Product, img: ProductImage): void {
    if (!confirm('¿Eliminar esta imagen?')) return;
    this.http.delete(`${API}/api/admin/products/${product.id}/images/${img.id}`).subscribe({
      next:  () => this.products.update(list => list.map(p => p.id === product.id ? { ...p, images: (p.images ?? []).filter(i => i.id !== img.id) } : p)),
      error: () => this.error.set('Error al eliminar la imagen'),
    });
  }

  openForm(): void    { this.editing.set(null); this.form.reset({ stock: 0, price: 0 }); this.showForm.set(true); }
  closeForm(): void   { this.showForm.set(false); this.saveError.set(null); }

  editProduct(p: Product): void {
    this.editing.set(p);
    this.form.patchValue({ name: p.name, categoryId: p.categoryId as any, price: p.price, stock: p.stock });
    this.showForm.set(true);
  }

  save(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    this.saveError.set(null);
    const v = this.form.value;
    const data: Partial<Product> = { name: v.name ?? undefined, categoryId: Number(v.categoryId), price: v.price ?? undefined, stock: v.stock ?? undefined };
    const req = this.editing() ? this.productApi.update(this.editing()!.id, data) : this.productApi.create(data);
    req.subscribe({
      next:  () => { this.saving.set(false); this.closeForm(); this.load(); },
      error: e  => { this.saving.set(false); this.saveError.set(e?.error?.message ?? 'Error al guardar'); },
    });
  }

  deleteProduct(id: number): void {
    if (!confirm('¿Eliminar este producto?')) return;
    this.productApi.delete(id).subscribe({ next: () => this.load(), error: () => this.error.set('Error al eliminar') });
  }
}
