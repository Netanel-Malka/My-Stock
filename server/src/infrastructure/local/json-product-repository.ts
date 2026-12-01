import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Product, ProductInput } from "../../domain/entities/product.js";
import type {
  ProductQuery,
  ProductRepository,
} from "../../domain/interfaces/product-repository.js";
import { filterAndSortProducts } from "../../domain/product-query.js";

export class JsonProductRepository implements ProductRepository {
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(
    private readonly filePath: string,
    private readonly exampleFilePath: string,
  ) {}

  async listActive(query: ProductQuery = {}) {
    const products = (await this.read()).filter((product) => product.isActive);
    return filterAndSortProducts(products, query);
  }

  async listAll() {
    return this.read();
  }

  async create(input: ProductInput) {
    return this.mutate((products) => {
      const now = new Date().toISOString();
      const product: Product = {
        ...input,
        id: randomUUID(),
        slug: createSlug(input.name),
        createdAt: now,
        updatedAt: now,
      };
      products.unshift(product);
      return product;
    });
  }

  async update(id: string, input: ProductInput) {
    return this.mutate((products) => {
      const index = products.findIndex((product) => product.id === id);
      if (index < 0) return null;
      const updated = {
        ...products[index],
        ...input,
        updatedAt: new Date().toISOString(),
      };
      products[index] = updated;
      return updated;
    });
  }

  async remove(id: string) {
    return this.mutate((products) => {
      const index = products.findIndex((product) => product.id === id);
      if (index < 0) return null;
      return products.splice(index, 1)[0];
    });
  }

  private async read(): Promise<Product[]> {
    try {
      const contents = await readFile(this.filePath, "utf8");
      return JSON.parse(contents) as Product[];
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        const examples = await readFile(this.exampleFilePath, "utf8");
        return JSON.parse(examples) as Product[];
      }
      throw error;
    }
  }

  private async mutate<T>(operation: (products: Product[]) => T): Promise<T> {
    const pending = this.writeQueue.then(async () => {
      const products = await this.read();
      const result = operation(products);
      await mkdir(path.dirname(this.filePath), { recursive: true });
      const temporaryPath = `${this.filePath}.${randomUUID()}.tmp`;
      await writeFile(
        temporaryPath,
        `${JSON.stringify(products, null, 2)}\n`,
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

function createSlug(name: string) {
  const base = name
    .normalize("NFKC")
    .toLocaleLowerCase("he")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
  return `${base || "product"}-${randomUUID().slice(0, 8)}`;
}
