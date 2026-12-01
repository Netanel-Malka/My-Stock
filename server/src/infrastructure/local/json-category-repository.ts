import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Category } from "../../domain/entities/category.js";
import type { ProductRepository } from "../../domain/interfaces/product-repository.js";
import type { CategoryRepository } from "../../domain/interfaces/category-repository.js";

const defaultNames = [
  "כלי בית",
  "בלונים ואקססוריז",
  "פארם וניקיון",
  "יצירה וכתיבה",
  "חד פעמי",
  "צעצועים ומשחקים",
  "מתנות",
];

export class JsonCategoryRepository implements CategoryRepository {
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(
    private readonly filePath: string,
    private readonly products: ProductRepository,
  ) {}

  async list() {
    return (await this.read()).sort((left, right) =>
      left.name.localeCompare(right.name, "he"),
    );
  }

  async create(name: string) {
    return this.mutate((categories) => {
      if (categories.some((category) => sameName(category.name, name))) {
        throw new Error("כבר קיימת קטגוריה בשם הזה");
      }
      const now = new Date().toISOString();
      const category: Category = {
        id: randomUUID(),
        name,
        slug: createSlug(name),
        createdAt: now,
        updatedAt: now,
      };
      categories.push(category);
      return category;
    });
  }

  async update(id: string, name: string) {
    return this.mutate(async (categories) => {
      if (
        categories.some(
          (category) => category.id !== id && sameName(category.name, name),
        )
      ) {
        throw new Error("כבר קיימת קטגוריה בשם הזה");
      }
      const category = categories.find((item) => item.id === id);
      if (!category) return null;

      const previousName = category.name;
      for (const product of await this.products.listAll()) {
        if (product.category !== previousName) continue;
        await this.products.update(product.id, {
          ...productInput(product),
          category: name,
        });
      }

      category.name = name;
      category.slug = createSlug(name);
      category.updatedAt = new Date().toISOString();
      return category;
    });
  }

  async remove(id: string, replacementId?: string) {
    return this.mutate(async (categories) => {
      const index = categories.findIndex((category) => category.id === id);
      if (index < 0) return null;
      const category = categories[index];
      const replacement = replacementId
        ? categories.find((item) => item.id === replacementId)
        : undefined;
      if (replacementId && (!replacement || replacement.id === category.id)) {
        throw new Error("יש לבחור קטגוריה חלופית תקינה");
      }

      const linkedProducts = (await this.products.listAll()).filter(
        (product) => product.category === category.name,
      );
      if (linkedProducts.length > 0 && !replacement) {
        throw new Error("יש להעביר את המוצרים לקטגוריה אחרת לפני המחיקה");
      }
      for (const product of linkedProducts) {
        await this.products.update(product.id, {
          ...productInput(product),
          category: replacement!.name,
        });
      }

      return categories.splice(index, 1)[0];
    });
  }

  private async read(): Promise<Category[]> {
    try {
      const contents = await readFile(this.filePath, "utf8");
      return JSON.parse(contents) as Category[];
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      const products = await this.products.listAll();
      const names = new Set([
        ...defaultNames,
        ...products.map((product) => product.category),
      ]);
      const now = new Date().toISOString();
      return [...names].map((name) => ({
        id: `seed-${Buffer.from(name).toString("base64url")}`,
        name,
        slug: createSlug(name),
        createdAt: now,
        updatedAt: now,
      }));
    }
  }

  private async mutate<T>(
    operation: (categories: Category[]) => Promise<T> | T,
  ): Promise<T> {
    const pending = this.writeQueue.then(async () => {
      const categories = await this.read();
      const result = await operation(categories);
      await mkdir(path.dirname(this.filePath), { recursive: true });
      const temporaryPath = `${this.filePath}.${randomUUID()}.tmp`;
      await writeFile(
        temporaryPath,
        `${JSON.stringify(categories, null, 2)}\n`,
        "utf8",
      );
      await rename(temporaryPath, this.filePath);
      return result;
    });
    this.writeQueue = pending.then(
      () => undefined,
      () => undefined,
    );
    return pending;
  }
}

function productInput(
  product: Awaited<ReturnType<ProductRepository["listAll"]>>[number],
) {
  return {
    name: product.name,
    description: product.description,
    sku: product.sku,
    imageUrl: product.imageUrl,
    priceInAgorot: product.priceInAgorot,
    salePriceInAgorot: product.salePriceInAgorot,
    clubPriceInAgorot: product.clubPriceInAgorot,
    stockQuantity: product.stockQuantity,
    isActive: product.isActive,
    category: product.category,
  };
}

function sameName(left: string, right: string) {
  return (
    left.trim().toLocaleLowerCase("he") === right.trim().toLocaleLowerCase("he")
  );
}

function createSlug(name: string) {
  return `category-${Buffer.from(name.trim()).toString("base64url")}`;
}
