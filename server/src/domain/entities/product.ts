export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sku: string | null;
  imageUrl: string | null;
  priceInAgorot: number;
  salePriceInAgorot: number | null;
  clubPriceInAgorot: number | null;
  stockQuantity: number;
  isActive: boolean;
  category: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductInput {
  name: string;
  description: string | null;
  sku: string | null;
  imageUrl: string | null;
  priceInAgorot: number;
  salePriceInAgorot: number | null;
  clubPriceInAgorot: number | null;
  stockQuantity: number;
  isActive: boolean;
  category: string;
}
