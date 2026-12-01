import type { Prisma } from "@prisma/client";
import type {
  ProductQuery,
  ProductRepository,
} from "../../domain/interfaces/product-repository.js";
import { filterAndSortProducts } from "../../domain/product-query.js";
import type { Product, ProductInput } from "../../domain/entities/product.js";
import { prisma } from "./prisma.js";

export class PrismaProductRepository implements ProductRepository {
  async listActive(query: ProductQuery = {}) {
    const products = await this.list({ isActive: true });
    return filterAndSortProducts(products, query);
  }

  async listAll() {
    return this.list({});
  }

  async create(input: ProductInput) {
    const categoryId = await this.getCategoryId(input.category);
    const { category: _category, ...data } = input;
    const product = await prisma.product.create({
      data: { ...data, slug: createSlug(input.name), categoryId },
      include: { category: true },
    });

    return mapProduct(product);
  }

  async update(id: string, input: ProductInput) {
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) return null;

    const categoryId = await this.getCategoryId(input.category);
    const { category: _category, ...data } = input;
    const product = await prisma.product.update({
      where: { id },
      data: { ...data, categoryId },
      include: { category: true },
    });

    return mapProduct(product);
  }

  async remove(id: string) {
    const existing = await prisma.product.findUnique({
      where: { id },
      include: { category: true },
    });
    if (!existing) return null;

    await prisma.$transaction(async (transaction) => {
      await transaction.cartItem.deleteMany({ where: { productId: id } });
      await transaction.product.delete({ where: { id } });
    });

    return mapProduct(existing);
  }

  private async list(where: { isActive?: boolean }): Promise<Product[]> {
    const products = await prisma.product.findMany({
      where,
      include: { category: true },
      orderBy: { createdAt: "desc" },
    });

    return products.map(mapProduct);
  }

  private async getCategoryId(name: string) {
    const slug = `category-${Buffer.from(name).toString("base64url")}`;
    const category = await prisma.category.upsert({
      where: { slug },
      create: { name, slug },
      update: { name },
    });
    return category.id;
  }
}

type ProductWithCategory = Prisma.ProductGetPayload<{
  include: { category: true };
}> & {
  salePriceInAgorot?: number | null;
};

function mapProduct(product: ProductWithCategory): Product {
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    sku: product.sku,
    imageUrl: product.imageUrl,
    priceInAgorot: product.priceInAgorot,
    salePriceInAgorot: product.salePriceInAgorot ?? null,
    clubPriceInAgorot: product.clubPriceInAgorot,
    stockQuantity: product.stockQuantity,
    isActive: product.isActive,
    category: product.category.name,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}

function createSlug(name: string) {
  const base = name
    .normalize("NFKC")
    .toLocaleLowerCase("he")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
  return `${base || "product"}-${crypto.randomUUID().slice(0, 8)}`;
}
