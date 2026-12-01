import type { Request, Response } from "express";
import type { ListProducts } from "../../application/use-cases/list-products.js";
import type { ProductSort } from "../../domain/interfaces/product-repository.js";

export function createProductController(listProducts: ListProducts) {
  return {
    list: async (request: Request, response: Response) => {
      const sortValues: ProductSort[] = [
        "newest",
        "oldest",
        "name-asc",
        "name-desc",
        "price-asc",
        "price-desc",
      ];
      const sort = typeof request.query.sort === "string"
        && sortValues.includes(request.query.sort as ProductSort)
        ? request.query.sort as ProductSort
        : "newest";

      const products = await listProducts.execute({
        search: readQueryString(request.query.search),
        category: readQueryString(request.query.category),
        minPriceAgorot: readAgorot(request.query.minPrice),
        maxPriceAgorot: readAgorot(request.query.maxPrice),
        onlyInStock: request.query.inStock === "true",
        sort,
      });
      response.json({ data: products });
    },
  };
}

function readQueryString(value: unknown) {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
}

function readAgorot(value: unknown) {
  if (typeof value !== "string") return undefined;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return undefined;
  return Math.round(amount * 100);
}
