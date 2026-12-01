import type { Product, ProductInput } from "../entities/product.js";

export interface ProductRepository {
  listActive(): Promise<Product[]>;
  listAll(): Promise<Product[]>;
  create(input: ProductInput): Promise<Product>;
  update(id: string, input: ProductInput): Promise<Product | null>;
  remove(id: string): Promise<Product | null>;
}
