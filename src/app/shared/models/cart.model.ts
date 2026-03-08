import { Product } from './product.model';

export interface CartItem {
  id: number;          // product id usado como id del item
  productId: number;
  product: Product;
  quantity: number;
  size?: string;
}

export interface Cart {
  items: CartItem[];
}
