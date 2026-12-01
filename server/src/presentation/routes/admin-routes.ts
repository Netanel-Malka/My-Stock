import { Router } from "express";
import { createAdminController } from "../controllers/admin-controller.js";
import { requireAdmin } from "../middleware/admin-auth.js";
import { categoryRepository } from "../../infrastructure/database/category-repository.js";
import { productRepository } from "../../infrastructure/database/product-repository.js";
import { productImageUpload } from "../middleware/product-image-upload.js";

const controller = createAdminController(productRepository, categoryRepository);
export const adminRoutes = Router();

adminRoutes.post("/login", controller.login);
adminRoutes.delete("/session", controller.logout);
adminRoutes.get("/session", requireAdmin, controller.session);
adminRoutes.use(requireAdmin);
adminRoutes.post(
  "/uploads",
  productImageUpload.single("image"),
  controller.uploadImage,
);
adminRoutes.get("/categories", controller.listCategories);
adminRoutes.post("/categories", controller.createCategory);
adminRoutes.patch("/categories/:id", controller.updateCategory);
adminRoutes.delete("/categories/:id", controller.removeCategory);
adminRoutes.get("/products", controller.listProducts);
adminRoutes.post("/products", controller.createProduct);
adminRoutes.patch("/products/:id", controller.updateProduct);
adminRoutes.delete("/products/:id", controller.removeProduct);
