import assert from "node:assert/strict";
import test from "node:test";
import type { Product } from "./entities/product.js";
import { filterAndSortProducts } from "./product-query.js";

function product(
  overrides: Partial<Product> & Pick<Product, "id" | "name">,
): Product {
  const { id, name, ...fields } = overrides;
  return {
    id,
    name,
    slug: id,
    description: null,
    sku: null,
    imageUrl: null,
    priceInAgorot: 1000,
    salePriceInAgorot: null,
    clubPriceInAgorot: null,
    stockQuantity: 1,
    isActive: true,
    category: "כלי בית",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...fields,
  };
}

const products = [
  product({
    id: "sale",
    name: "קופסת אחסון",
    description: "קופסה למטבח",
    sku: "BOX-01",
    priceInAgorot: 2000,
    salePriceInAgorot: 1200,
    category: "כלי בית",
    stockQuantity: 4,
    createdAt: "2026-01-02T00:00:00.000Z",
  }),
  product({
    id: "gift",
    name: "מארז מתנה",
    sku: "GIFT-02",
    priceInAgorot: 1500,
    category: "מתנות",
    stockQuantity: 0,
    createdAt: "2026-01-03T00:00:00.000Z",
  }),
  product({
    id: "craft",
    name: "ערכת יצירה",
    description: "פעילות לילדים",
    sku: "CRAFT-03",
    priceInAgorot: 800,
    category: "יצירה וכתיבה",
    stockQuantity: 3,
    createdAt: "2026-01-01T00:00:00.000Z",
  }),
];

test("search matches product names, descriptions, SKUs, and categories", () => {
  assert.deepEqual(
    filterAndSortProducts(products, { search: "  CRAFT-03  " }).map((item) => item.id),
    ["craft"],
  );
  assert.deepEqual(
    filterAndSortProducts(products, { search: "מטבח" }).map((item) => item.id),
    ["sale"],
  );
  assert.deepEqual(
    filterAndSortProducts(products, { search: "מתנות" }).map((item) => item.id),
    ["gift"],
  );
});

test("category, price range, and stock filters use the discounted price", () => {
  const result = filterAndSortProducts(products, {
    category: "כלי בית",
    minPriceAgorot: 1000,
    maxPriceAgorot: 1300,
    onlyInStock: true,
  });

  assert.deepEqual(result.map((item) => item.id), ["sale"]);
});

test("price sorting uses sale prices without mutating the input", () => {
  const originalOrder = products.map((item) => item.id);
  const result = filterAndSortProducts(products, { sort: "price-asc" });

  assert.deepEqual(result.map((item) => item.id), ["craft", "sale", "gift"]);
  assert.deepEqual(products.map((item) => item.id), originalOrder);
});

test("default sorting returns newest products first", () => {
  assert.deepEqual(
    filterAndSortProducts(products, {}).map((item) => item.id),
    ["gift", "sale", "craft"],
  );
});
