import { Router } from "express";
import { productRepository } from "../../infrastructure/database/product-repository.js";
import { createPaymentProvider } from "../../infrastructure/payments/payment-provider-factory.js";
import type {
  CheckoutLine,
  ValidatedCheckoutLine,
} from "../../domain/payment.js";

export const paymentRoutes = Router();

paymentRoutes.post("/checkout", async (request, response) => {
  const provider = createPaymentProvider();
  if (!provider) {
    response.status(503).json({
      error: "Payments are not configured",
      code: "PAYMENTS_DISABLED",
    });
    return;
  }

  const lines = readCheckoutLines(request.body?.lines);
  if (!lines.length) {
    response.status(400).json({
      error: "The cart is empty",
      code: "EMPTY_CART",
    });
    return;
  }

  try {
    const products = await productRepository.listActive();
    const byId = new Map(products.map((product) => [product.id, product]));
    const validated: ValidatedCheckoutLine[] = [];

    for (const line of lines) {
      const product = byId.get(line.productId);
      if (!product || product.stockQuantity < line.quantity) {
        response.status(409).json({
          error: "A product is unavailable or has insufficient stock",
          code: "INVALID_CART",
          productId: line.productId,
        });
        return;
      }
      validated.push({
        productId: product.id,
        name: product.name,
        unitPriceInAgorot: product.salePriceInAgorot ?? product.priceInAgorot,
        quantity: line.quantity,
        imageUrl: absoluteImageUrl(product.imageUrl),
      });
    }

    const publicUrl = (
      process.env.API_PUBLIC_URL ?? "http://localhost:4000"
    ).replace(/\/$/, "");
    const clientOrigin = (
      process.env.CLIENT_ORIGIN ?? "http://localhost:3000"
    ).split(",")[0].trim().replace(/\/$/, "");

    const session = await provider.createCheckoutSession(validated, {
      lines,
      successUrl: `${clientOrigin}/?payment=success&session={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${clientOrigin}/?payment=cancelled`,
    });

    response.status(201).json({
      data: {
        sessionId: session.id,
        redirectUrl: session.redirectUrl,
        provider: provider.name,
      },
      webhookUrl: `${publicUrl}/api/v1/payments/webhooks/${provider.name}`,
    });
  } catch (error) {
    console.error("Could not create a payment session.", error);
    response.status(502).json({
      error: "Unable to start checkout",
      code: "PAYMENT_PROVIDER_ERROR",
    });
  }
});

paymentRoutes.post("/webhooks/stripe", (request, response) => {
  const provider = createPaymentProvider();
  if (!provider || provider.name !== "stripe") {
    response.status(404).json({ error: "Stripe webhook is not configured" });
    return;
  }

  const result = provider.verifyWebhook(
    Buffer.isBuffer(request.body) ? request.body : Buffer.from(""),
    request.header("stripe-signature"),
  );
  if (!result.valid) {
    response.status(400).json({ error: "Invalid webhook signature" });
    return;
  }

  // Provider events are verified here before orders or fulfillment are processed.
  response.status(200).json({ received: true });
});

function readCheckoutLines(value: unknown): CheckoutLine[] {
  if (!Array.isArray(value)) return [];
  const lines: CheckoutLine[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Record<string, unknown>;
    if (
      typeof candidate.productId === "string"
      && typeof candidate.quantity === "number"
      && Number.isInteger(candidate.quantity)
      && candidate.quantity > 0
      && candidate.quantity <= 99
    ) {
      lines.push({
        productId: candidate.productId,
        quantity: candidate.quantity,
      });
    }
  }
  return lines;
}

function absoluteImageUrl(imageUrl: string | null) {
  if (!imageUrl) return null;
  if (/^https?:\/\//i.test(imageUrl)) return imageUrl;
  const publicUrl = (process.env.API_PUBLIC_URL ?? "http://localhost:4000")
    .replace(/\/$/, "");
  return `${publicUrl}${imageUrl.startsWith("/") ? "" : "/"}${imageUrl}`;
}
