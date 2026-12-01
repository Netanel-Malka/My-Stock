import { createHmac, timingSafeEqual } from "node:crypto";
import type {
  CheckoutRequest,
  CheckoutSession,
  PaymentProvider,
  ValidatedCheckoutLine,
} from "../../domain/payment.js";

export class StripePaymentProvider implements PaymentProvider {
  readonly name = "stripe";

  constructor(
    private readonly secretKey: string,
    private readonly webhookSecret: string,
  ) {}

  async createCheckoutSession(
    lines: ValidatedCheckoutLine[],
    request: CheckoutRequest,
  ): Promise<CheckoutSession> {
    const form = new URLSearchParams();
    form.set("mode", "payment");
    form.set("success_url", request.successUrl);
    form.set("cancel_url", request.cancelUrl);
    form.set("client_reference_id", createReference(lines));
    form.set("currency", "ils");

    lines.forEach((line, index) => {
      form.set(`line_items[${index}][quantity]`, String(line.quantity));
      form.set(
        `line_items[${index}][price_data][currency]`,
        "ils",
      );
      form.set(
        `line_items[${index}][price_data][unit_amount]`,
        String(line.unitPriceInAgorot),
      );
      form.set(
        `line_items[${index}][price_data][product_data][name]`,
        line.name,
      );
      if (line.imageUrl) {
        form.set(
          `line_items[${index}][price_data][product_data][images][0]`,
          line.imageUrl,
        );
      }
    });

    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form,
    });

    const result = await response.json() as {
      id?: string;
      url?: string;
      error?: { message?: string };
    };

    if (!response.ok || !result.id || !result.url) {
      throw new Error(result.error?.message ?? "Unable to create payment session");
    }

    return {
      id: result.id,
      redirectUrl: result.url,
      paymentStatus: "pending",
    };
  }

  verifyWebhook(rawBody: Buffer, signature: string | undefined) {
    if (!signature) return { valid: false as const };

    const parts = signature.split(",").reduce<Record<string, string[]>>(
      (result, item) => {
        const separator = item.indexOf("=");
        if (separator < 0) return result;
        const key = item.slice(0, separator);
        const value = item.slice(separator + 1);
        result[key] = [...(result[key] ?? []), value];
        return result;
      },
      {},
    );
    const timestamp = parts.t?.[0];
    const signatures = parts.v1 ?? [];
    if (!timestamp || signatures.length === 0) return { valid: false as const };

    const payload = `${timestamp}.${rawBody.toString("utf8")}`;
    const expected = createHmac("sha256", this.webhookSecret)
      .update(payload)
      .digest("hex");

    const valid = signatures.some((candidate) => {
      const candidateBuffer = Buffer.from(candidate, "hex");
      const expectedBuffer = Buffer.from(expected, "hex");
      return candidateBuffer.length === expectedBuffer.length
        && timingSafeEqual(candidateBuffer, expectedBuffer);
    });

    if (!valid) return { valid: false as const };

    try {
      return { valid: true as const, event: JSON.parse(rawBody.toString("utf8")) };
    } catch {
      return { valid: false as const };
    }
  }
}

function createReference(lines: ValidatedCheckoutLine[]) {
  return lines
    .slice(0, 10)
    .map((line) => `${line.productId}:${line.quantity}`)
    .join(",");
}
