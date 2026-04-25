import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import { CartItem } from '../../shared/models/cart.model';
import { Product } from '../../shared/models/product.model';

const STORAGE_KEY_PREFIX = 'elemental_cart';
const ANONYMOUS_CART_KEY = `${STORAGE_KEY_PREFIX}:anonymous`;

@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly auth = inject(AuthService);
  private readonly storageKey = computed(() => this.buildStorageKey(this.auth.email()));
  private readonly itemsSig = signal<CartItem[]>(this.load(this.storageKey()));

  items     = this.itemsSig.asReadonly();
  itemCount = computed(() => this.items().reduce((acc, i) => acc + i.quantity, 0));
  subtotal  = computed(() => this.items().reduce((acc, i) => acc + i.product.price * i.quantity, 0));
  total     = computed(() => this.subtotal()); 

  constructor() {
    effect(() => {
      this.itemsSig.set(this.load(this.storageKey()));
    });
  }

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

  private set(items: CartItem[]): void {
    this.itemsSig.set(items);
    try {
      localStorage.setItem(this.storageKey(), JSON.stringify(items));
    } catch {
    }
  }

  private load(key: string): CartItem[] {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  private buildStorageKey(email: string | null): string {
    if (!email) return ANONYMOUS_CART_KEY;
    return `${STORAGE_KEY_PREFIX}:${email.trim().toLowerCase()}`;
  }
}
