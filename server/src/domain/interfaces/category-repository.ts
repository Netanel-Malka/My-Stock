import type { Category } from "../entities/category.js";

export interface CategoryRepository {
  list(): Promise<Category[]>;
  create(name: string): Promise<Category>;
  update(id: string, name: string): Promise<Category | null>;
  remove(id: string, replacementId?: string): Promise<Category | null>;
}
