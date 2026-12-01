import type { PaymentProvider } from "../../domain/payment.js";
import { StripePaymentProvider } from "./payment-provider.js";

export function createPaymentProvider(): PaymentProvider | null {
  const provider = (process.env.PAYMENT_PROVIDER ?? "disabled").toLowerCase();

  if (provider === "stripe") {
    if (!process.env.STRIPE_SECRET_KEY) {
      throw new Error("STRIPE_SECRET_KEY is required when PAYMENT_PROVIDER=stripe");
    }
    if (!process.env.STRIPE_WEBHOOK_SECRET) {
      throw new Error("STRIPE_WEBHOOK_SECRET is required when PAYMENT_PROVIDER=stripe");
    }
    return new StripePaymentProvider(
      process.env.STRIPE_SECRET_KEY,
      process.env.STRIPE_WEBHOOK_SECRET,
    );
  }

  return null;
}
