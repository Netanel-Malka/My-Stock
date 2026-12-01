import type { Product } from "./entities/product.js";
import type { ProductQuery } from "./interfaces/product-repository.js";

export function filterAndSortProducts(
  products: Product[],
  query: ProductQuery,
): Product[] {
  const search = normalizeSearch(query.search);

  const filtered = products.filter((product) => {
    if (search) {
      const searchable = normalizeSearch(
        `${product.name} ${product.description ?? ""} ${product.sku ?? ""} ${product.category}`,
      );
      if (!searchable.includes(search)) return false;
    }
    if (query.category && product.category !== query.category) return false;
    if (
      query.minPriceAgorot !== undefined &&
      effectivePrice(product) < query.minPriceAgorot
    ) return false;
    if (
      query.maxPriceAgorot !== undefined &&
      effectivePrice(product) > query.maxPriceAgorot
    ) return false;
    if (query.onlyInStock && product.stockQuantity <= 0) return false;
    return true;
  });

  return [...filtered].sort((first, second) => {
    switch (query.sort) {
      case "oldest":
        return first.createdAt.localeCompare(second.createdAt);
      case "name-asc":
        return first.name.localeCompare(second.name, "he");
      case "name-desc":
        return second.name.localeCompare(first.name, "he");
      case "price-asc":
        return effectivePrice(first) - effectivePrice(second);
      case "price-desc":
        return effectivePrice(second) - effectivePrice(first);
      default:
        return second.createdAt.localeCompare(first.createdAt);
    }
  });
}

function effectivePrice(product: Product) {
  return product.salePriceInAgorot ?? product.priceInAgorot;
}

function normalizeSearch(value?: string) {
  return (value ?? "")
    .normalize("NFKC")
    .trim()
    .toLocaleLowerCase("he");
}
