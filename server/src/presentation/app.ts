import cors from "cors";
import express from "express";
import path from "node:path";
import { apiRoutes } from "./routes/index.js";

export const app = express();
const allowedOrigins = (process.env.CLIENT_ORIGIN ?? "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim());

app.disable("x-powered-by");
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use("/api/v1/payments/webhooks", express.raw({ type: "application/json" }));
app.use(express.json({ limit: "1mb" }));
app.use("/uploads", express.static(path.resolve(process.cwd(), "uploads")));
app.use("/api/v1", apiRoutes);
app.use((_request, response) => {
  response.status(404).json({ error: "Not found" });
});
app.use(
  (
    error: unknown,
    _request: express.Request,
    response: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error(error);
    response.status(500).json({ error: "Internal server error" });
  },
);
