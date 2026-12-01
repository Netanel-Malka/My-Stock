import type { Request, Response } from "express";
import type { ProductInput } from "../../domain/entities/product.js";
import type { CategoryRepository } from "../../domain/interfaces/category-repository.js";
import type { ProductRepository } from "../../domain/interfaces/product-repository.js";
import {
  clearAdminSession,
  setAdminSession,
  signIn,
} from "../middleware/admin-auth.js";

export function createAdminController(
  products: ProductRepository,
  categories: CategoryRepository,
) {
  return {
    login: (request: Request, response: Response) => {
      const { username, password } = request.body as {
        username?: unknown;
        password?: unknown;
      };
      if (typeof username !== "string" || typeof password !== "string") {
        response.status(400).json({ error: "יש להזין שם משתמש וסיסמה" });
        return;
      }
      if (!signIn(username, password)) {
        response.status(401).json({ error: "שם המשתמש או הסיסמה שגויים" });
        return;
      }
      setAdminSession(response);
      response.json({ data: { username } });
    },
    logout: (_request: Request, response: Response) => {
      clearAdminSession(response);
      response.status(204).end();
    },
    session: (_request: Request, response: Response) => {
      response.json({ data: { username: process.env.ADMIN_USERNAME } });
    },
    listProducts: async (_request: Request, response: Response) => {
      response.json({ data: await products.listAll() });
    },
    listCategories: async (_request: Request, response: Response) => {
      response.json({ data: await categories.list() });
    },
    createCategory: async (request: Request, response: Response) => {
      const name = parseCategoryName(request.body);
      if (!name) {
        response.status(400).json({ error: "יש להזין שם קטגוריה עד 80 תווים" });
        return;
      }
      try {
        response.status(201).json({ data: await categories.create(name) });
      } catch (error) {
        if (
          error instanceof Error &&
          error.message === "כבר קיימת קטגוריה בשם הזה"
        ) {
          response.status(409).json({ error: error.message });
          return;
        }
        throw error;
      }
    },
    updateCategory: async (request: Request, response: Response) => {
      const id = request.params.id;
      const name = parseCategoryName(request.body);
      if (typeof id !== "string" || !name) {
        response.status(400).json({ error: "יש להזין שם קטגוריה תקין" });
        return;
      }
      try {
        const category = await categories.update(id, name);
        if (!category) {
          response.status(404).json({ error: "הקטגוריה לא נמצאה" });
          return;
        }
        response.json({ data: category });
      } catch (error) {
        if (
          error instanceof Error &&
          error.message === "כבר קיימת קטגוריה בשם הזה"
        ) {
          response.status(409).json({ error: error.message });
          return;
        }
        throw error;
      }
    },
    removeCategory: async (request: Request, response: Response) => {
      const id = request.params.id;
      const replacementId = (
        request.body as { replacementId?: unknown } | undefined
      )?.replacementId;
      if (
        typeof id !== "string" ||
        (replacementId !== undefined && typeof replacementId !== "string")
      ) {
        response.status(400).json({ error: "בקשת מחיקה לא תקינה" });
        return;
      }
      try {
        const category = await categories.remove(
          id,
          replacementId as string | undefined,
        );
        if (!category) {
          response.status(404).json({ error: "הקטגוריה לא נמצאה" });
          return;
        }
        response.json({ data: category });
      } catch (error) {
        if (error instanceof Error) {
          response.status(409).json({ error: error.message });
          return;
        }
        throw error;
      }
    },
    createProduct: async (request: Request, response: Response) => {
      const input = parseProductInput(request.body);
      if (!input) {
        response.status(400).json({ error: "בדקו שם, קטגוריה, מחיר ומלאי" });
        return;
      }
      if (!(await categoryExists(categories, input.category))) {
        response.status(400).json({ error: "יש לבחור קטגוריה קיימת" });
        return;
      }
      response.status(201).json({ data: await products.create(input) });
    },
    updateProduct: async (request: Request, response: Response) => {
      const id = request.params.id;
      if (typeof id !== "string") {
        response.status(400).json({ error: "מזהה מוצר לא תקין" });
        return;
      }
      const input = parseProductInput(request.body);
      if (!input) {
        response.status(400).json({ error: "בדקו שם, קטגוריה, מחיר ומלאי" });
        return;
      }
      if (!(await categoryExists(categories, input.category))) {
        response.status(400).json({ error: "יש לבחור קטגוריה קיימת" });
        return;
      }
      const product = await products.update(id, input);
      if (!product) {
        response.status(404).json({ error: "המוצר לא נמצא" });
        return;
      }
      response.json({ data: product });
    },
    removeProduct: async (request: Request, response: Response) => {
      const id = request.params.id;
      if (typeof id !== "string") {
        response.status(400).json({ error: "מזהה מוצר לא תקין" });
        return;
      }
      const product = await products.remove(id);
      if (!product) {
        response.status(404).json({ error: "המוצר לא נמצא" });
        return;
      }
      response.json({ data: product });
    },
    uploadImage: (request: Request, response: Response) => {
      if (!request.file) {
        response.status(400).json({ error: "צריך לבחור תמונת מוצר" });
        return;
      }
      const baseUrl = (
        process.env.API_PUBLIC_URL ?? "http://localhost:4000"
      ).replace(/\/$/, "");
      response.status(201).json({
        data: {
          imageUrl: `${baseUrl}/uploads/products/${request.file.filename}`,
        },
      });
    },
  };
}

function parseCategoryName(body: unknown) {
  if (!body || typeof body !== "object") return null;
  const name = (body as Record<string, unknown>).name;
  if (typeof name !== "string") return null;
  const normalized = name.trim();
  return normalized.length > 0 && normalized.length <= 80 ? normalized : null;
}

async function categoryExists(categories: CategoryRepository, name: string) {
  const normalized = name.trim().toLocaleLowerCase("he");
  return (await categories.list()).some(
    (category) => category.name.trim().toLocaleLowerCase("he") === normalized,
  );
}

function parseProductInput(body: unknown): ProductInput | null {
  if (!body || typeof body !== "object") return null;
  const value = body as Record<string, unknown>;
  const name = typeof value.name === "string" ? value.name.trim() : "";
  const category =
    typeof value.category === "string" ? value.category.trim() : "";
  const priceInAgorot = Number(value.priceInAgorot);
  const stockQuantity = Number(value.stockQuantity);
  const salePriceInAgorot = optionalPrice(value.salePriceInAgorot);
  const clubPriceInAgorot = optionalPrice(value.clubPriceInAgorot);
  const imageUrl =
    typeof value.imageUrl === "string" ? value.imageUrl.trim() : "";

  if (
    !name ||
    name.length > 160 ||
    !category ||
    category.length > 80 ||
    !Number.isSafeInteger(priceInAgorot) ||
    priceInAgorot < 1 ||
    !Number.isSafeInteger(stockQuantity) ||
    stockQuantity < 0 ||
    salePriceInAgorot === undefined ||
    clubPriceInAgorot === undefined ||
    imageUrl.length > 2000
  )
    return null;

  const description =
    typeof value.description === "string" ? value.description.trim() : "";
  const sku = typeof value.sku === "string" ? value.sku.trim() : "";
  const isActive = value.isActive !== false;

  return {
    name,
    category,
    description: description || null,
    sku: sku || null,
    imageUrl: imageUrl || null,
    priceInAgorot,
    salePriceInAgorot,
    clubPriceInAgorot,
    stockQuantity,
    isActive,
  };
}

function optionalPrice(value: unknown): number | null | undefined {
  if (value === null || value === "" || value === undefined) return null;
  const price = Number(value);
  return Number.isSafeInteger(price) && price >= 0 ? price : undefined;
}
