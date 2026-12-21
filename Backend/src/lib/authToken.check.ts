// Self-check: npx tsx src/lib/authToken.check.ts
import assert from "assert";
process.env.AUTH_SECRET = "x".repeat(32);
import { signToken, verifyToken } from "./authToken";

const token = signToken({ role: "seller", id: 7 });
assert.deepStrictEqual(verifyToken(token), { role: "seller", id: 7 });

const [body, sig] = token.split(".");
const forged = Buffer.from(JSON.stringify({ role: "admin", id: 7, exp: Date.now() + 1e9 })).toString("base64url");
assert.strictEqual(verifyToken(`${forged}.${sig}`), null, "tampered payload must fail");
assert.strictEqual(verifyToken(`${body}.${sig}x`), null, "tampered signature must fail");
assert.strictEqual(verifyToken(signToken({ role: "admin", id: 1 }, Date.now() - 13 * 3600e3)), null, "expired must fail");
assert.strictEqual(verifyToken("garbage"), null);
console.log("authToken ok");
