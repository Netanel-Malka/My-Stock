import type { Request, Response } from "express";
import type { ListProducts } from "../../application/use-cases/list-products.js";

export function createProductController(listProducts: ListProducts) {
  return {
    list: async (_request: Request, response: Response) => {
      const products = await listProducts.execute();
      response.json({ data: products });
    },
  };
}
