import { createHmac, timingSafeEqual } from "crypto";

export type AuthRole = "admin" | "seller";
export type AuthClaims = { role: AuthRole; id: number };

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) throw new Error("AUTH_SECRET must be set to at least 32 characters");
  return value;
}

// Called at boot so a misconfigured server fails loudly instead of on first login.
export function assertAuthConfigured() {
  secret();
}

function sign(body: string) {
  return createHmac("sha256", secret()).update(body).digest("base64url");
}

// ponytail: stateless HMAC token (no revocation before expiry); add a DB session table if forced logout is needed.
export function signToken(claims: AuthClaims, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ ...claims, exp: now + TOKEN_TTL_MS })).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function verifyToken(token: string, now = Date.now()): AuthClaims | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = Buffer.from(sign(body));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (typeof payload.exp !== "number" || payload.exp < now) return null;
    if ((payload.role !== "admin" && payload.role !== "seller") || !Number.isInteger(payload.id)) return null;
    return { role: payload.role, id: payload.id };
  } catch {
    return null;
  }
}
