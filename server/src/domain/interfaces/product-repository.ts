import type { Product, ProductInput } from "../entities/product.js";

export interface ProductRepository {
  listActive(query?: ProductQuery): Promise<Product[]>;
  listAll(): Promise<Product[]>;
  create(input: ProductInput): Promise<Product>;
  update(id: string, input: ProductInput): Promise<Product | null>;
  remove(id: string): Promise<Product | null>;
}

export type ProductSort =
  | "newest"
  | "oldest"
  | "name-asc"
  | "name-desc"
  | "price-asc"
  | "price-desc";

export interface ProductQuery {
  search?: string;
  category?: string;
  minPriceAgorot?: number;
  maxPriceAgorot?: number;
  onlyInStock?: boolean;
  sort?: ProductSort;
}
