import path from "node:path";
import { JsonCategoryRepository } from "../local/json-category-repository.js";
import { PrismaCategoryRepository } from "./prisma-category-repository.js";
import { productRepository } from "./product-repository.js";

export const categoryRepository = process.env.DATABASE_URL
  ? new PrismaCategoryRepository()
  : new JsonCategoryRepository(
      path.resolve(process.cwd(), "data", "categories.json"),
      productRepository,
    );
