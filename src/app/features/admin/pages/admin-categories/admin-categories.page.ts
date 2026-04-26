import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { CategoryApi } from '../../../../core/api/category.api';
import { Category } from '../../../../shared/models/product.model';

interface CategoryFormPayload {
  name: string;
  description: string;
  parentId: number | null;
}

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './admin-categories.page.html',
  styleUrl: './admin-categories.page.scss',
})
export class AdminCategoriesPage implements OnInit {
  private readonly categoryApi = inject(CategoryApi);
  private readonly fb          = inject(FormBuilder);

  categories      = signal<Category[]>([]);
  loading         = signal(true);
  error           = signal<string | null>(null);
  showForm        = signal(false);
  editing         = signal<Category | null>(null);
  saving          = signal(false);
  saveError       = signal<string | null>(null);
  pendingDeleteId = signal<number | null>(null);

  rootCategories = computed(() =>
    this.categories().filter(c => !c.parentId)
  );

  form = this.fb.group({
    name:        ['', Validators.required],
    description: [''],
    parentId:    [null as number | null],
  });

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.categoryApi.getAll().subscribe({
      next:  c  => { this.categories.set(c); this.loading.set(false); },
      error: () => { this.error.set('Error cargando categorías'); this.loading.set(false); },
    });
  }

  openForm(): void { this.editing.set(null); this.form.reset(); this.showForm.set(true); }
  closeForm(): void { this.showForm.set(false); this.saveError.set(null); }

  editCat(c: Category): void {
    this.editing.set(c);
    this.form.patchValue({
      name:        c.name,
      description: c.description ?? '',
      parentId:    c.parentId ?? null,
    });
    this.showForm.set(true);
  }

  save(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    const v = this.form.value;
    const payload: CategoryFormPayload = {
      name:        v.name ?? '',
      description: v.description ?? '',
      parentId:    v.parentId ? Number(v.parentId) : null,
    };
    const req = this.editing()
      ? this.categoryApi.update(this.editing()!.id, payload)
      : this.categoryApi.create(payload);
    req.subscribe({
      next:  () => { this.saving.set(false); this.closeForm(); this.load(); },
      error: e  => { this.saving.set(false); this.saveError.set(e?.error?.message ?? 'Error'); },
    });
  }

  deleteCat(id: number): void { this.pendingDeleteId.set(id); }

  confirmDelete(): void {
    const id = this.pendingDeleteId();
    if (id === null) return;
    this.pendingDeleteId.set(null);
    this.categoryApi.delete(id).subscribe({
      next:  () => this.load(),
      error: () => this.error.set('Error al eliminar la categoría'),
    });
  }

  cancelDelete(): void { this.pendingDeleteId.set(null); }

  parentName(parentId: number | null | undefined): string {
    if (!parentId) return '—';
    return this.categories().find(c => c.id === parentId)?.name ?? '—';
  }
}
