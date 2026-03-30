import { Injectable, computed, signal } from '@angular/core';
import { CartItem } from '../../shared/models/cart.model';
import { Product } from '../../shared/models/product.model';

const STORAGE_KEY = 'elemental_cart';

@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly itemsSig = signal<CartItem[]>(this.load());

  // Public readonly signals
  items     = this.itemsSig.asReadonly();
  itemCount = computed(() => this.items().reduce((acc, i) => acc + i.quantity, 0));
  subtotal  = computed(() => this.items().reduce((acc, i) => acc + i.product.price * i.quantity, 0));
  total     = computed(() => this.subtotal()); // Sin IVA por ahora (backend gestiona totales)

  // ---- Mutations ----

  add(product: Product, quantity = 1, size?: string): void {
    const normSize = size ?? undefined;
    const items    = this.itemsSig();
    const idx      = items.findIndex(i => i.productId === product.id && i.size === normSize);

    if (idx >= 0) {
      const updated = [...items];
      updated[idx] = { ...updated[idx], quantity: updated[idx].quantity + quantity };
      this.set(updated);
    } else {
      this.set([...items, {
        id:        0,
        productId: product.id,
        product,
        quantity,
        size:      normSize,
      }]);
    }
  }

  update(productId: number, quantity: number, size?: string): void {
    const normSize = size ?? undefined;
    if (quantity <= 0) { this.remove(productId, normSize); return; }
    this.set(
      this.itemsSig().map(i =>
        i.productId === productId && i.size === normSize ? { ...i, quantity } : i
      )
    );
  }

  remove(productId: number, size?: string): void {
    const normSize = size ?? undefined;
    this.set(this.itemsSig().filter(i => !(i.productId === productId && i.size === normSize)));
  }

  clear(): void { this.set([]); }

  // ---- Private ----

  private set(items: CartItem[]): void {
    this.itemsSig.set(items);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // localStorage quota exceeded — estado mantenido solo en memoria
    }
  }

  private load(): CartItem[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }
}
