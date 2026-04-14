import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { CategoryApi } from '../../../../core/api/category.api';
import { Category } from '../../../../shared/models/product.model';

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './admin-categories.page.html',
  styleUrl: './admin-categories.page.scss',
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

  openForm(): void           { this.editing.set(null); this.form.reset(); this.showForm.set(true); }
  closeForm(): void          { this.showForm.set(false); this.saveError.set(null); }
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
