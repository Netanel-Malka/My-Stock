import path from "node:path";
import { JsonProductRepository } from "../local/json-product-repository.js";
import { PrismaProductRepository } from "./prisma-product-repository.js";

export const productRepository = process.env.DATABASE_URL
  ? new PrismaProductRepository()
  : new JsonProductRepository(
      path.resolve(process.cwd(), "data", "products.json"),
      path.resolve(process.cwd(), "data", "products.example.json"),
    );