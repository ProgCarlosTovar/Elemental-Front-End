import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { ProductApi } from '../../../core/api/product.api';
import { CategoryApi } from '../../../core/api/category.api';
import { Product, Category, ProductImage } from '../../../shared/models/product.model';

const API = 'http://localhost:8080';

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <div class="container-el page">
      <div class="admin-header">
        <a class="back-link" routerLink="/admin">← Admin</a>
        <h1 class="page-title">Productos</h1>
        <button class="btn-el btn-el--primary btn-el--sm" (click)="openForm()">+ Nuevo producto</button>
      </div>

      <div class="alert-el alert-el--error" *ngIf="error()">{{ error() }}</div>
      <div class="spinner-el spinner-el--center" *ngIf="loading()"></div>

      <div class="admin-table-wrap" *ngIf="!loading()">
        <table class="admin-table">
          <thead>
            <tr>
              <th>IMÁGENES</th><th>ID</th><th>Nombre</th><th>Categoría</th><th>Precio</th><th>Stock</th><th></th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let p of products()">
              <td>
                <div class="images-cell">
                  <!-- Miniaturas existentes -->
                  <div class="thumb-wrap" *ngFor="let img of p.images">
                    <img [src]="img.imageUrl" [alt]="p.name">
                    <button class="thumb-del" (click)="deleteImage(p, img)" title="Eliminar">×</button>
                  </div>
                  <!-- Botón añadir -->
                  <div class="thumb-add" (click)="triggerUpload(p)" title="Añadir imagen">
                    <span>+</span>
                  </div>
                  <input type="file" accept="image/*"
                         [id]="'upload-' + p.id"
                         style="display:none"
                         (change)="onFileSelected($event, p)">
                </div>
              </td>
              <td class="muted">{{ p.id }}</td>
              <td>{{ p.name }}</td>
              <td class="muted">{{ p.categoryName }}</td>
              <td>{{ p.price | number:'1.2-2' }} €</td>
              <td><span [class.text-danger]="p.stock === 0">{{ p.stock }}</span></td>
              <td class="actions">
                <button class="btn-el btn-el--secondary btn-el--sm" (click)="editProduct(p)">Editar</button>
                <button class="btn-el btn-el--sm del-btn" (click)="deleteProduct(p.id)">Eliminar</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="upload-toast" *ngIf="uploading()">Subiendo imagen...</div>

      <!-- MODAL -->
      <div class="modal-overlay" *ngIf="showForm()" (click)="closeForm()"></div>
      <div class="modal" *ngIf="showForm()">
        <div class="modal__header">
          <h2 class="modal__title">{{ editing() ? 'Editar producto' : 'Nuevo producto' }}</h2>
          <button class="modal__close" (click)="closeForm()">×</button>
        </div>
        <form [formGroup]="form" (ngSubmit)="save()" novalidate>
          <div class="form-el__group">
            <label class="form-el__label">Nombre</label>
            <input class="form-el__input" formControlName="name" placeholder="Nombre del producto">
          </div>
          <div class="form-el__group">
            <label class="form-el__label">Categoría</label>
            <select class="form-el__select" formControlName="categoryId">
              <option value="">Seleccionar...</option>
              <option *ngFor="let c of categories()" [value]="c.id">{{ c.name }}</option>
            </select>
          </div>
          <div class="form-row">
            <div class="form-el__group">
              <label class="form-el__label">Precio (€)</label>
              <input class="form-el__input" formControlName="price" type="number" step="0.01" placeholder="0.00">
            </div>
            <div class="form-el__group">
              <label class="form-el__label">Stock</label>
              <input class="form-el__input" formControlName="stock" type="number" placeholder="0">
            </div>
          </div>
          <div class="alert-el alert-el--error" *ngIf="saveError()">{{ saveError() }}</div>
          <div class="modal__actions">
            <button class="btn-el btn-el--secondary" type="button" (click)="closeForm()">Cancelar</button>
            <button class="btn-el btn-el--primary" type="submit" [disabled]="saving()">
              {{ saving() ? 'Guardando...' : 'Guardar' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .admin-header { display: flex; align-items: center; gap: 16px; margin-bottom: 32px; flex-wrap: wrap; .page-title { flex: 1; margin: 0; } }
    .back-link { font-size: 10px; letter-spacing: 0.1em; text-transform: uppercase; color: #666; text-decoration: none; &:hover { color: #000; } }
    .page-title { font-size: 14px; font-weight: 300; letter-spacing: 0.15em; text-transform: uppercase; }
    .admin-table-wrap { overflow-x: auto; }
    .admin-table {
      width: 100%; border-collapse: collapse; font-size: 12px;
      th { text-align: left; font-size: 10px; letter-spacing: 0.1em; text-transform: uppercase; color: #666; padding: 12px 8px 12px 0; border-bottom: 1px solid #E5E5E5; }
      td { padding: 10px 8px 10px 0; border-bottom: 1px solid #E5E5E5; vertical-align: middle; }
      .muted { color: #666; }
    }
    .images-cell { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
    .thumb-wrap {
      position: relative; width: 48px; height: 60px; flex-shrink: 0;
      img { width: 100%; height: 100%; object-fit: cover; display: block; }
    }
    .thumb-del {
      position: absolute; top: -6px; right: -6px;
      width: 18px; height: 18px; border-radius: 50%;
      background: #F44336; color: #fff; border: none;
      font-size: 12px; cursor: pointer; display: flex;
      align-items: center; justify-content: center; padding: 0;
      line-height: 1;
    }
    .thumb-add {
      width: 48px; height: 60px; background: #F5F5F5; border: 1px dashed #ccc;
      display: flex; align-items: center; justify-content: center;
      cursor: pointer; font-size: 20px; color: #999; flex-shrink: 0;
      &:hover { background: #eee; color: #333; }
    }
    .actions { display: flex; gap: 8px; justify-content: flex-end; }
    .del-btn { border-color: #F44336; color: #F44336; &:hover { background: #F44336; color: #fff; } }
    .text-danger { color: #F44336; }
    .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .upload-toast { position: fixed; bottom: 24px; right: 24px; background: #1a1a1a; color: #fff; padding: 12px 20px; font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; z-index: 300; }
    .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 200; }
    .modal {
      position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
      background: #fff; width: 100%; max-width: 480px; max-height: 90vh; overflow-y: auto; padding: 32px; z-index: 201;
      &__header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
      &__title { font-size: 13px; font-weight: 500; letter-spacing: 0.1em; text-transform: uppercase; }
      &__close { background: none; border: none; font-size: 24px; cursor: pointer; color: #666; &:hover { color: #000; } }
      &__actions { display: flex; justify-content: flex-end; gap: 12px; margin-top: 24px; }
    }
  `]
})
export class AdminProductsPage implements OnInit {
  private productApi  = inject(ProductApi);
  private categoryApi = inject(CategoryApi);
  private fb          = inject(FormBuilder);
  private http        = inject(HttpClient);

  products   = signal<Product[]>([]);
  categories = signal<Category[]>([]);
  loading    = signal(true);
  error      = signal<string | null>(null);
  showForm   = signal(false);
  editing    = signal<Product | null>(null);
  saving     = signal(false);
  saveError  = signal<string | null>(null);
  uploading  = signal(false);

  form = this.fb.group({
    name:       ['', Validators.required],
    categoryId: ['', Validators.required],
    price:      [0, [Validators.required, Validators.min(0)]],
    stock:      [0, [Validators.required, Validators.min(0)]],
  });

  ngOnInit() {
    this.load();
    this.categoryApi.getAll().subscribe(c => this.categories.set(c));
  }

  load() {
    this.loading.set(true);
    this.productApi.getAll().subscribe({
      next: p  => { this.products.set(p); this.loading.set(false); },
      error: () => { this.error.set('Error cargando productos'); this.loading.set(false); },
    });
  }

  triggerUpload(p: Product) {
    document.getElementById('upload-' + p.id)?.click();
  }

  onFileSelected(event: Event, product: Product) {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;

    const file = input.files[0];
    const formData = new FormData();
    formData.append('file', file);

    this.uploading.set(true);
    this.http.post<ProductImage>(
      `${API}/api/admin/products/${product.id}/images`,
      formData
    ).subscribe({
      next: (img) => {
        this.uploading.set(false);
        this.products.update(list =>
          list.map(p => p.id === product.id
            ? { ...p, images: [...(p.images ?? []), img], imageUrl: p.images?.length === 0 ? img.imageUrl : p.imageUrl }
            : p)
        );
        input.value = '';
      },
      error: () => { this.uploading.set(false); this.error.set('Error al subir la imagen'); }
    });
  }

  deleteImage(product: Product, img: ProductImage) {
    if (!confirm('¿Eliminar esta imagen?')) return;
    this.http.delete(`${API}/api/admin/products/${product.id}/images/${img.id}`)
      .subscribe({
        next: () => {
          this.products.update(list =>
            list.map(p => p.id === product.id
              ? { ...p, images: (p.images ?? []).filter(i => i.id !== img.id) }
              : p)
          );
        },
        error: () => this.error.set('Error al eliminar la imagen')
      });
  }

  openForm() { this.editing.set(null); this.form.reset({ stock: 0, price: 0 }); this.showForm.set(true); }

  editProduct(p: Product) {
    this.editing.set(p);
    this.form.patchValue({ name: p.name, categoryId: p.categoryId as any, price: p.price, stock: p.stock });
    this.showForm.set(true);
  }

  closeForm() { this.showForm.set(false); this.saveError.set(null); }

  save() {
    if (this.form.invalid) return;
    this.saving.set(true);
    this.saveError.set(null);
    const v = this.form.value;
    const data: Partial<Product> = {
      name: v.name ?? undefined,
      categoryId: Number(v.categoryId),
      price: v.price ?? undefined,
      stock: v.stock ?? undefined,
    };
    const req = this.editing()
      ? this.productApi.update(this.editing()!.id, data)
      : this.productApi.create(data);
    req.subscribe({
      next: () => { this.saving.set(false); this.closeForm(); this.load(); },
      error: (e) => { this.saving.set(false); this.saveError.set(e?.error?.message ?? 'Error al guardar'); },
    });
  }

  deleteProduct(id: number) {
    if (!confirm('¿Eliminar este producto?')) return;
    this.productApi.delete(id).subscribe({
      next: () => this.load(),
      error: () => this.error.set('Error al eliminar'),
    });
  }
}