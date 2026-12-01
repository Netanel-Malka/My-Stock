import { Router } from "express";
import { ListProducts } from "../../application/use-cases/list-products.js";
import { productRepository } from "../../infrastructure/database/product-repository.js";
import { createProductController } from "../controllers/product-controller.js";

const controller = createProductController(new ListProducts(productRepository));
export const productRoutes = Router();

productRoutes.get("/", controller.list);
