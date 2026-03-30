import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { CategoryApi } from '../../../core/api/category.api';
import { Category } from '../../../shared/models/product.model';

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="pg">

      <div class="pg__head">
        <div>
          <h1 class="pg__title">Categorías</h1>
          <p class="pg__subtitle">{{ categories().length }} categorías en total</p>
        </div>
        <button class="btn-primary" (click)="openForm()">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          Nueva categoría
        </button>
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
                <th class="tbl__th tbl__th--id">#</th>
                <th class="tbl__th">Nombre</th>
                <th class="tbl__th">Descripción</th>
                <th class="tbl__th tbl__th--actions"></th>
              </tr>
            </thead>
            <tbody>
              @for (c of categories(); track c.id) {
                <tr class="tbl__tr">
                  <td class="tbl__td tbl__td--id">{{ c.id }}</td>
                  <td class="tbl__td tbl__td--name">{{ c.name }}</td>
                  <td class="tbl__td tbl__td--muted">{{ c.description ?? '—' }}</td>
                  <td class="tbl__td tbl__td--actions">
                    <button class="act-btn act-btn--edit" (click)="editCat(c)" title="Editar">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                        <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
                        <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
                      </svg>
                    </button>
                    <button class="act-btn act-btn--del" (click)="deleteCat(c.id)" title="Eliminar">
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
                  <td colspan="4" class="tbl__empty">No hay categorías. Crea la primera.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      <!-- MODAL -->
      @if (showForm()) {
        <div class="modal-backdrop" (click)="closeForm()">
          <div class="modal" (click)="$event.stopPropagation()">
            <div class="modal__header">
              <h2 class="modal__title">{{ editing() ? 'Editar categoría' : 'Nueva categoría' }}</h2>
              <button class="modal__close" (click)="closeForm()">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="16" height="16">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
            <form [formGroup]="form" (ngSubmit)="save()" class="modal__body" novalidate>
              <div class="field">
                <label class="field__label">Nombre</label>
                <input class="field__input" formControlName="name" placeholder="Nombre de la categoría" />
              </div>
              <div class="field">
                <label class="field__label">Descripción <span class="field__opt">(opcional)</span></label>
                <input class="field__input" formControlName="description" placeholder="Describe la categoría..." />
              </div>
              @if (saveError()) { <div class="alert-err">{{ saveError() }}</div> }
              <div class="modal__footer">
                <button class="btn-ghost" type="button" (click)="closeForm()">Cancelar</button>
                <button class="btn-primary" type="submit" [disabled]="saving()">
                  @if (saving()) { <span class="btn-spinner"></span> Guardando... }
                  @else { {{ editing() ? 'Guardar cambios' : 'Crear categoría' }} }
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
      text-transform: uppercase; color: #a1a1aa; background: #fafafa; border-bottom: 1px solid #e4e4e7;
      &--id { width: 56px; } &--actions { width: 80px; }
    }
    .tbl__tr { border-bottom: 1px solid #f4f4f5; transition: background 0.12s; &:last-child { border-bottom: none; } &:hover { background: #fafafa; } }
    .tbl__td {
      padding: 14px 16px; color: #3f3f46; vertical-align: middle;
      &--id { color: #d4d4d8; font-size: 11px; font-variant-numeric: tabular-nums; }
      &--name { font-weight: 500; color: #111; } &--muted { color: #a1a1aa; } &--actions { text-align: right; }
    }
    .tbl__empty { padding: 48px; text-align: center; color: #a1a1aa; font-size: 12px; }
    .act-btn {
      display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 30px;
      background: transparent; border: 1px solid transparent; cursor: pointer; transition: all 0.15s;
      svg { width: 13px; height: 13px; }
      &--edit { color: #71717a; &:hover { background: #f4f4f5; border-color: #d4d4d8; color: #111; } }
      &--del  { color: #d4d4d8; &:hover { background: #fef2f2; border-color: #fca5a5; color: #dc2626; } }
    }
    .modal-backdrop {
      position: fixed; inset: 0; background: rgba(0,0,0,0.45); z-index: 1000;
      display: flex; align-items: center; justify-content: center; animation: fade-in 0.2s ease;
    }
    @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
    .modal {
      background: #fff; width: 100%; max-width: 440px; border: 1px solid #e4e4e7; animation: slide-up 0.22s ease;
      &__header { display: flex; align-items: center; justify-content: space-between; padding: 24px 28px 20px; border-bottom: 1px solid #f4f4f5; }
      &__title { font-size: 14px; font-weight: 600; color: #111; margin: 0; letter-spacing: 0; text-transform: none; }
      &__close { background: transparent; border: none; cursor: pointer; color: #a1a1aa; padding: 2px; &:hover { color: #111; } }
      &__body { padding: 24px 28px; }
      &__footer { display: flex; justify-content: flex-end; gap: 8px; padding-top: 20px; }
    }
    @keyframes slide-up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
    .field {
      margin-bottom: 20px;
      &__label { display: block; font-size: 10px; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase; color: #71717a; margin-bottom: 6px; }
      &__opt { text-transform: none; letter-spacing: 0; font-weight: 400; color: #a1a1aa; }
      &__input {
        width: 100%; padding: 9px 12px; border: 1px solid #e4e4e7; background: #fafafa;
        font-size: 12px; color: #111; outline: none; font-family: inherit; transition: border-color 0.2s;
        &:focus { border-color: #111; background: #fff; } &::placeholder { color: #c4c4c4; }
      }
    }
  `]
})
export class AdminCategoriesPage implements OnInit {
  private readonly categoryApi = inject(CategoryApi);
  private readonly fb          = inject(FormBuilder);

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

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.categoryApi.getAll().subscribe({
      next:  c  => { this.categories.set(c); this.loading.set(false); },
      error: () => { this.error.set('Error cargando categorías'); this.loading.set(false); },
    });
  }

  openForm(): void          { this.editing.set(null); this.form.reset(); this.showForm.set(true); }
  closeForm(): void         { this.showForm.set(false); this.saveError.set(null); }
  editCat(c: Category): void { this.editing.set(c); this.form.patchValue(c); this.showForm.set(true); }

  save(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    const req = this.editing()
      ? this.categoryApi.update(this.editing()!.id, this.form.value as any)
      : this.categoryApi.create(this.form.value as any);
    req.subscribe({
      next:  () => { this.saving.set(false); this.closeForm(); this.load(); },
      error: e  => { this.saving.set(false); this.saveError.set(e?.error?.message ?? 'Error'); },
    });
  }

  deleteCat(id: number): void {
    if (!confirm('¿Eliminar esta categoría?')) return;
    this.categoryApi.delete(id).subscribe({ next: () => this.load() });
  }
}
