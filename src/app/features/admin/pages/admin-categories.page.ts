import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CategoryApi } from '../../../core/api/category.api';
import { Category } from '../../../shared/models/product.model';

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <div class="container-el page">
      <div class="admin-header">
        <a class="back-link" routerLink="/admin">← Admin</a>
        <h1 class="page-title">Categorías</h1>
        <button class="btn-el btn-el--primary btn-el--sm" (click)="openForm()">+ Nueva categoría</button>
      </div>

      <div class="alert-el alert-el--error" *ngIf="error()">{{ error() }}</div>
      <div class="spinner-el spinner-el--center" *ngIf="loading()"></div>

      <div class="admin-table-wrap" *ngIf="!loading()">
        <table class="admin-table">
          <thead>
            <tr><th>ID</th><th>Nombre</th><th>Descripción</th><th></th></tr>
          </thead>
          <tbody>
            <tr *ngFor="let c of categories()">
              <td class="muted">{{ c.id }}</td>
              <td>{{ c.name }}</td>
              <td class="muted">{{ c.description ?? '—' }}</td>
              <td class="actions">
                <button class="btn-el btn-el--secondary btn-el--sm" (click)="editCat(c)">Editar</button>
                <button class="btn-el btn-el--sm del-btn" (click)="deleteCat(c.id)">Eliminar</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- MODAL -->
      <div class="modal-overlay" *ngIf="showForm()" (click)="closeForm()"></div>
      <div class="modal" *ngIf="showForm()">
        <div class="modal__header">
          <h2 class="modal__title">{{ editing() ? 'Editar categoría' : 'Nueva categoría' }}</h2>
          <button class="modal__close" (click)="closeForm()">×</button>
        </div>
        <form [formGroup]="form" (ngSubmit)="save()" novalidate>
          <div class="form-el__group">
            <label class="form-el__label">Nombre</label>
            <input class="form-el__input" formControlName="name" placeholder="Nombre de la categoría">
          </div>
          <div class="form-el__group">
            <label class="form-el__label">Descripción</label>
            <input class="form-el__input" formControlName="description" placeholder="Descripción (opcional)">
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
    .admin-header {
      display: flex; align-items: center; gap: 16px; margin-bottom: 32px; flex-wrap: wrap;
      .page-title { flex: 1; margin: 0; }
    }
    .back-link { font-size: 10px; letter-spacing: 0.1em; text-transform: uppercase; color: #666; text-decoration: none; &:hover { color: #000; } }
    .page-title { font-size: 14px; font-weight: 300; letter-spacing: 0.15em; text-transform: uppercase; }
    .admin-table-wrap { overflow-x: auto; }
    .admin-table {
      width: 100%; border-collapse: collapse; font-size: 12px;
      th { text-align: left; font-size: 10px; letter-spacing: 0.1em; text-transform: uppercase; color: #666; padding: 12px 0; border-bottom: 1px solid #E5E5E5; }
      td { padding: 14px 0; border-bottom: 1px solid #E5E5E5; vertical-align: middle; }
      .muted { color: #666; }
    }
    .actions { display: flex; gap: 8px; justify-content: flex-end; }
    .del-btn { border-color: #F44336; color: #F44336; &:hover { background: #F44336; color: #fff; } }
    .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 200; }
    .modal {
      position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
      background: #fff; width: 100%; max-width: 420px; padding: 32px; z-index: 201;
      &__header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
      &__title { font-size: 13px; font-weight: 500; letter-spacing: 0.1em; text-transform: uppercase; }
      &__close { background: none; border: none; font-size: 24px; cursor: pointer; color: #666; &:hover { color: #000; } }
      &__actions { display: flex; justify-content: flex-end; gap: 12px; margin-top: 24px; }
    }
  `]
})
export class AdminCategoriesPage implements OnInit {
  private categoryApi = inject(CategoryApi);
  private fb          = inject(FormBuilder);

  categories = signal<Category[]>([]);
  loading    = signal(true);
  error      = signal<string | null>(null);
  showForm   = signal(false);
  editing    = signal<Category | null>(null);
  saving     = signal(false);
  saveError  = signal<string | null>(null);

  form = this.fb.group({
    name:        ['', Validators.required],
    description: [''],
  });

  ngOnInit() { this.load(); }

  load() {
    this.loading.set(true);
    this.categoryApi.getAll().subscribe({
      next: c  => { this.categories.set(c); this.loading.set(false); },
      error: () => { this.error.set('Error cargando categorías'); this.loading.set(false); },
    });
  }

  openForm()     { this.editing.set(null); this.form.reset(); this.showForm.set(true); }
  closeForm()    { this.showForm.set(false); this.saveError.set(null); }
  editCat(c: Category) { this.editing.set(c); this.form.patchValue(c); this.showForm.set(true); }

  save() {
    if (this.form.invalid) return;
    this.saving.set(true);
    const req = this.editing()
      ? this.categoryApi.update(this.editing()!.id, this.form.value as any)
      : this.categoryApi.create(this.form.value as any);

    req.subscribe({
      next: () => { this.saving.set(false); this.closeForm(); this.load(); },
      error: (e) => { this.saving.set(false); this.saveError.set(e?.error?.message ?? 'Error'); },
    });
  }

  deleteCat(id: number) {
    if (!confirm('¿Eliminar esta categoría?')) return;
    this.categoryApi.delete(id).subscribe({ next: () => this.load() });
  }
}
