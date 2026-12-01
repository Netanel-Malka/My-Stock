import type {
  ProductQuery,
  ProductRepository,
} from "../../domain/interfaces/product-repository.js";

export class ListProducts {
  constructor(private readonly products: ProductRepository) {}

  execute(query?: ProductQuery) {
    return this.products.listActive(query);
  }
}
