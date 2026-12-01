import type { ProductRepository } from "../../domain/interfaces/product-repository.js";

export class ListProducts {
  constructor(private readonly products: ProductRepository) {}

  execute() {
    return this.products.listActive();
  }
}
