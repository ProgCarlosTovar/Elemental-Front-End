import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AddressApi } from '../../../core/api/address.api';
import { Address } from '../../../shared/models/order.model';

interface NominatimAddress {
  road?: string;
  house_number?: string;
  city?: string;
  town?: string;
  village?: string;
  postcode?: string;
}

interface NominatimResult {
  place_id: number;
  address: NominatimAddress;
  display_name: string;
}

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './addresses.page.html',
  styleUrl: './addresses.page.scss',
})
export class AddressesPage implements OnInit {
  private readonly fb          = inject(FormBuilder);
  private readonly addressApi  = inject(AddressApi);
  private readonly http        = inject(HttpClient);

  addresses       = signal<Address[]>([]);
  loading         = signal(true);
  showForm        = signal(false);
  saving          = signal(false);
  deletingId      = signal<number | null>(null);
  confirmDeleteId = signal<number | null>(null);
  error           = signal<string | null>(null);
  searchResults   = signal<NominatimResult[]>([]);

  private searchTimeout: ReturnType<typeof setTimeout> | null = null;

  form = this.fb.group({
    street:     ['', Validators.required],
    city:       ['', Validators.required],
    postalCode: ['', Validators.required],
    country:    ['España', Validators.required],
  });

  ngOnInit() {
    this.load();
  }

  private load() {
    this.addressApi.getAll().subscribe({
      next: data => { this.addresses.set(data); this.loading.set(false); },
      error: ()   => this.loading.set(false),
    });
  }

  onStreetInput(event: Event) {
    const value = this.inputValue(event);
    if (this.searchTimeout) clearTimeout(this.searchTimeout);
    if (value.length < 4) { this.searchResults.set([]); return; }
    this.searchTimeout = setTimeout(() => {
      this.http.get<NominatimResult[]>(
        `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=es&q=${encodeURIComponent(value)}`
      ).subscribe(res => this.searchResults.set(res.slice(0, 5)));
    }, 400);
  }

  selectSuggestion(result: NominatimResult) {
    const a = result.address;
    this.form.patchValue({
      street:     `${a.road ?? ''} ${a.house_number ?? ''}`.trim(),
      city:       a.city ?? a.town ?? a.village ?? '',
      postalCode: a.postcode ?? '',
    });
    this.searchResults.set([]);
  }

  save() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.saving.set(true);
    const { street, city, postalCode, country } = this.form.value;
    this.addressApi.create({ street: street!, city: city!, postalCode: postalCode!, country: country! })
      .subscribe({
        next: addr => {
          this.addresses.update(list => [addr, ...list]);
          this.form.reset({ country: 'España' });
          this.showForm.set(false);
          this.saving.set(false);
        },
        error: () => this.saving.set(false),
      });
  }

  requestDelete(id: number) {
    this.error.set(null);
    this.confirmDeleteId.set(id);
  }

  cancelDelete() {
    this.confirmDeleteId.set(null);
  }

  confirmDelete() {
    const id = this.confirmDeleteId();
    if (id === null) return;
    this.confirmDeleteId.set(null);
    this.deletingId.set(id);
    this.addressApi.delete(id).subscribe({
      next: () => {
        this.addresses.update(list => list.filter(a => a.id !== id));
        this.deletingId.set(null);
      },
      error: () => {
        this.deletingId.set(null);
        this.error.set('Esta dirección está vinculada a un pedido y no puede eliminarse.');
      },
    });
  }

  toggleForm() {
    this.showForm.update(v => !v);
    if (!this.showForm()) {
      this.form.reset({ country: 'España' });
      this.searchResults.set([]);
    }
  }

  hasError(field: string): boolean {
    const c = this.form.get(field)!;
    return c.invalid && (c.dirty || c.touched);
  }

  private inputValue(event: Event): string {
    return event.target instanceof HTMLInputElement ? event.target.value : '';
  }
}
