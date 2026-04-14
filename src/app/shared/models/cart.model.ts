import { Product } from './product.model';

export interface CartItem {
  id: number;
  productId: number;
  product: Product;
  quantity: number;
  size?: string;
}

export interface Cart {
  items: CartItem[];
}
