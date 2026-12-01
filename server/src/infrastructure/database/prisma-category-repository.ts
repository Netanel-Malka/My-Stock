import type { Category } from "../../domain/entities/category.js";
import type { CategoryRepository } from "../../domain/interfaces/category-repository.js";
import { prisma } from "./prisma.js";

export class PrismaCategoryRepository implements CategoryRepository {
  async list(): Promise<Category[]> {
    const categories = await prisma.category.findMany({
      orderBy: { name: "asc" },
    });
    return categories.map(mapCategory);
  }

  async create(name: string) {
    await this.ensureNameAvailable(name);
    const category = await prisma.category.create({
      data: { name, slug: createSlug(name) },
    });
    return mapCategory(category);
  }

  async update(id: string, name: string) {
    const existing = await prisma.category.findUnique({ where: { id } });
    if (!existing) return null;
    await this.ensureNameAvailable(name, id);
    const category = await prisma.category.update({
      where: { id },
      data: { name, slug: createSlug(name) },
    });
    return mapCategory(category);
  }

  async remove(id: string, replacementId?: string) {
    const existing = await prisma.category.findUnique({ where: { id } });
    if (!existing) return null;
    if (replacementId === id) throw new Error("יש לבחור קטגוריה חלופית תקינה");

    await prisma.$transaction(async (transaction) => {
      const productCount = await transaction.product.count({
        where: { categoryId: id },
      });
      if (productCount > 0 && !replacementId) {
        throw new Error("יש להעביר את המוצרים לקטגוריה אחרת לפני המחיקה");
      }
      if (replacementId) {
        const replacement = await transaction.category.findUnique({
          where: { id: replacementId },
        });
        if (!replacement) throw new Error("יש לבחור קטגוריה חלופית תקינה");
        await transaction.product.updateMany({
          where: { categoryId: id },
          data: { categoryId: replacementId },
        });
      }
      await transaction.category.delete({ where: { id } });
    });

    return mapCategory(existing);
  }

  private async ensureNameAvailable(name: string, exceptId?: string) {
    const existing = await prisma.category.findFirst({
      where: {
        name: { equals: name, mode: "insensitive" },
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
    });
    if (existing) throw new Error("כבר קיימת קטגוריה בשם הזה");
  }
}

function mapCategory(category: {
  id: string;
  name: string;
  slug: string;
  createdAt: Date;
  updatedAt: Date;
}): Category {
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    createdAt: category.createdAt.toISOString(),
    updatedAt: category.updatedAt.toISOString(),
  };
}

function createSlug(name: string) {
  return `category-${Buffer.from(name.trim()).toString("base64url")}`;
}
