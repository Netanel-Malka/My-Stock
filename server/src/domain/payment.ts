export interface CheckoutLine {
  productId: string;
  quantity: number;
}

export interface ValidatedCheckoutLine {
  productId: string;
  name: string;
  unitPriceInAgorot: number;
  quantity: number;
  imageUrl: string | null;
}

export interface CheckoutRequest {
  lines: CheckoutLine[];
  successUrl: string;
  cancelUrl: string;
}

export interface CheckoutSession {
  id: string;
  redirectUrl: string;
  paymentStatus: "pending";
}

export interface PaymentProvider {
  readonly name: string;
  createCheckoutSession(
    lines: ValidatedCheckoutLine[],
    request: CheckoutRequest,
  ): Promise<CheckoutSession>;
  verifyWebhook(rawBody: Buffer, signature: string | undefined):
    | { valid: true; event: unknown }
    | { valid: false };
}
