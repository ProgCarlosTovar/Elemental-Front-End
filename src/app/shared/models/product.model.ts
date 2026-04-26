export interface ProductImage {
  id: number;
  imageUrl: string;
  zoomImageUrl?: string;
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
  images?: ProductImage[];
  createDate?: string;
  updateDate?: string;
}

export interface Category {
  id: number;
  parentId?: number | null;
  name: string;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
}
