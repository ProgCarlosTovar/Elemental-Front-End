import { Injectable, computed, signal } from '@angular/core';
import { CartItem } from '../../shared/models/cart.model';
import { Product } from '../../shared/models/product.model';

const STORAGE_KEY = 'elemental_cart';

@Injectable({ providedIn: 'root' })
export class CartStore {
  private itemsSig = signal<CartItem[]>(this.load());

  // Public readonly signals
  items     = this.itemsSig.asReadonly();
  itemCount = computed(() => this.items().reduce((acc, i) => acc + i.quantity, 0));
  subtotal  = computed(() => this.items().reduce((acc, i) => acc + i.product.price * i.quantity, 0));
  total     = computed(() => this.subtotal()); // Sin IVA por ahora (backend gestiona totales)

  // ---- Mutations ----

  add(product: Product, quantity = 1, size?: string): void {
    const items = this.itemsSig();
    const idx   = items.findIndex(i => i.productId === product.id && i.size === size);

    if (idx >= 0) {
      const updated = [...items];
      updated[idx] = { ...updated[idx], quantity: updated[idx].quantity + quantity };
      this.set(updated);
    } else {
      this.set([...items, {
        id: product.id,
        productId: product.id,
        product,
        quantity,
        size,
      }]);
    }
  }

  update(productId: number, quantity: number, size?: string): void {
    if (quantity <= 0) { this.remove(productId, size); return; }
    this.set(
      this.itemsSig().map(i =>
        i.productId === productId && i.size === size ? { ...i, quantity } : i
      )
    );
  }

  remove(productId: number, size?: string): void {
    this.set(this.itemsSig().filter(i => !(i.productId === productId && i.size === size)));
  }

  clear(): void { this.set([]); }

  // ---- Private ----

  private set(items: CartItem[]): void {
    this.itemsSig.set(items);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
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
