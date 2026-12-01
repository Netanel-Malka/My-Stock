import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import type { RequestHandler } from "express";

const cookieName = "my_stock_admin";
const sessionLifetimeSeconds = 60 * 60 * 8;
const configuredSecret = process.env.ADMIN_SESSION_SECRET;

if (process.env.NODE_ENV === "production" && !configuredSecret) {
  throw new Error("ADMIN_SESSION_SECRET must be set in production");
}
if (configuredSecret && Buffer.byteLength(configuredSecret) < 32) {
  throw new Error("ADMIN_SESSION_SECRET must contain at least 32 characters");
}

const sessionSecret = configuredSecret
  ? Buffer.from(configuredSecret)
  : randomBytes(32);

export function signIn(username: string, password: string) {
  const expectedUsername = process.env.ADMIN_USERNAME;
  const expectedPassword = process.env.ADMIN_PASSWORD;
  if (!expectedUsername || !expectedPassword) return false;

  const valid =
    constantTimeEqual(username, expectedUsername) &&
    constantTimeEqual(password, expectedPassword);
  return valid;
}

export function setAdminSession(response: import("express").Response) {
  const payload = Buffer.from(
    JSON.stringify({
      sub: "admin",
      exp: Math.floor(Date.now() / 1000) + sessionLifetimeSeconds,
    }),
  ).toString("base64url");
  const signature = createHmac("sha256", sessionSecret)
    .update(payload)
    .digest("base64url");
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  response.setHeader(
    "Set-Cookie",
    `${cookieName}=${payload}.${signature}; HttpOnly; SameSite=Lax; Path=/api/v1/admin; Max-Age=${sessionLifetimeSeconds}${secure}`,
  );
}

export function clearAdminSession(response: import("express").Response) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  response.setHeader(
    "Set-Cookie",
    `${cookieName}=; HttpOnly; SameSite=Lax; Path=/api/v1/admin; Max-Age=0${secure}`,
  );
}

export const requireAdmin: RequestHandler = (request, response, next) => {
  const token = request.headers.cookie
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`))
    ?.slice(cookieName.length + 1);

  if (!token || !isValidSession(token)) {
    response.status(401).json({ error: "Authentication required" });
    return;
  }
  next();
};

function isValidSession(token: string) {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return false;

  const expected = createHmac("sha256", sessionSecret).update(payload).digest();
  let received: Buffer;
  try {
    received = Buffer.from(signature, "base64url");
  } catch {
    return false;
  }
  if (
    received.length !== expected.length ||
    !timingSafeEqual(received, expected)
  )
    return false;

  try {
    const session = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as {
      sub?: string;
      exp?: number;
    };
    return (
      session.sub === "admin" &&
      typeof session.exp === "number" &&
      session.exp > Date.now() / 1000
    );
  } catch {
    return false;
  }
}

function constantTimeEqual(left: string, right: string) {
  const leftDigest = createHash("sha256").update(left).digest();
  const rightDigest = createHash("sha256").update(right).digest();
  return timingSafeEqual(leftDigest, rightDigest);
}
