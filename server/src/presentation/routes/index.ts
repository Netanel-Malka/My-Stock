import { Router } from "express";
import { categoryRepository } from "../../infrastructure/database/category-repository.js";
import { adminRoutes } from "./admin-routes.js";
import { productRoutes } from "./product-routes.js";
import { paymentRoutes } from "./payment-routes.js";

export const apiRoutes = Router();

apiRoutes.get("/health", (_request, response) => {
  response.json({ status: "ok", service: "my-stock-api" });
});
apiRoutes.get("/categories", async (_request, response, next) => {
  try {
    response.json({ data: await categoryRepository.list() });
  } catch (error) {
    next(error);
  }
});
apiRoutes.use("/products", productRoutes);
apiRoutes.use("/payments", paymentRoutes);
apiRoutes.use("/admin", adminRoutes);
