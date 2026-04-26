import { Product } from './product.model';

export type OrderStatus = 'PENDING' | 'PAID' | 'FAILED' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
export interface OrderDetail {
  id: number;
  orderId: number;
  productId: number;
  productName?: string;
  imageUrl?: string;
  product?: Product;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface Order {
  id: number;
  customerEmail: string;
  status: OrderStatus;
  payMethod?: string;
  cardBrand?: string;
  cardLast4?: string;
  totalAmount: number;
  total?: number;
  address?: Address | null;
  items: OrderDetail[];
  createDate: string;
  createdAt?: string;
}

export interface OrderRequest {
  addressId?: number;
  street?: string;
  city?: string;
  postalCode?: string;
  country?: string;
  payMethod: string;
  items?: { productId: number; quantity: number; unitPrice: number }[];
  total?: number;
  totalAmount?: number;
}

export interface Address {
  id: number;
  userId: number;
  street: string;
  city: string;
  postalCode: string;
  country: string;
  createdAt?: string;
  updatedAt?: string;
}
