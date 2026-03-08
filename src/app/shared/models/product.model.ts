export interface Product {
  id: number;
  name: string;
  price: number;
  stock: number;
  categoryId?: number;
  categoryName?: string;
  imageUrl?: string;
  description?: string;
  createDate?: string;
  updateDate?: string;
}

export interface Category {
  id: number;
  parentId?: number;
  name: string;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
}
export interface ProductImage {
  id: number;
  imageUrl: string;
  sortOrder: number;
}
export interface Product {
  id: number;
  name: string;
  price: number;
  stock: number;
  categoryId?: number;
  categoryName?: string;
  imageUrl?: string;
  description?: string;
  images?: ProductImage[];  // ← añadir
  createDate?: string;
  updateDate?: string;
}