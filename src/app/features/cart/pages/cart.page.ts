import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CartStore } from '../../../core/state/cart.store';
import { CartItem } from '../../../shared/models/cart.model';

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './cart.page.html',
  styleUrl: './cart.page.scss',
})
export class CartPage {
  cart = inject(CartStore);

  inc(item: CartItem)    { this.cart.update(item.productId, item.quantity + 1, item.size); }
  dec(item: CartItem)    { this.cart.update(item.productId, item.quantity - 1, item.size); }
  remove(item: CartItem) { this.cart.remove(item.productId, item.size); }
}
