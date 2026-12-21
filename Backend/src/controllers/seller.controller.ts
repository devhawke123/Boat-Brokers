import { createHash, randomBytes } from "crypto";
import fs from "fs";
import path from "path";
import type { Request, Response } from "express";
import { hashPassword, verifyPassword } from "../lib/password";
import {
  countSellerBoats,
  createSeller,
  deleteSeller,
  findAllSellers,
  findSellerByEmail,
  findSellerById,
  findSellerByPasswordResetToken,
  updateSeller,
} from "../models/seller.model";
import {
  changeSellerPasswordSchema,
  createSellerSchema,
  forgotSellerPasswordSchema,
  resetSellerPasswordSchema,
  sellerLoginSchema,
  updateSellerSchema,
  updateSellerStatusSchema,
} from "../schemas/seller.schema";
import { serializeSeller } from "../views/seller.view";
import { signToken } from "../lib/authToken";
import { normalizeEmail } from "../lib/normalizeEmail";
import { isAdmin } from "../middleware/auth";
import {
  sendSellerPasswordChangedEmail,
  sendSellerPasswordResetEmail,
  sendSellerWelcomeEmail,
} from "../lib/email";
import { publicSiteOrigin } from "../lib/publicOrigin";

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
const uploadsRoot = path.resolve(__dirname, "..", "..", "uploads");

// Stored paths look like "/uploads/sellers/abc.jpg" — resolve under uploads/
// and refuse anything that would escape it.
function resolveUpload(stored: string) {
  if (!stored.startsWith("/uploads/")) return null;
  const abs = path.resolve(uploadsRoot, stored.slice("/uploads/".length));
  return abs.startsWith(uploadsRoot + path.sep) ? abs : null;
}

function hashResetToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function listSellers(_req: Request, res: Response) {
  const sellers = await findAllSellers();
  res.json(sellers.map(serializeSeller));
}

export async function getSeller(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid seller id" });

  const seller = await findSellerById(id);
  if (!seller) return res.status(404).json({ error: "Seller not found" });
  res.json(serializeSeller(seller));
}

export async function createSellerHandler(req: Request, res: Response) {
  const parsed = createSellerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const email = normalizeEmail(parsed.data.email);
  const existing = await findSellerByEmail(email);
  if (existing) return res.status(409).json({ error: "Email already in use" });

  const plainPassword = parsed.data.password;
  const seller = await createSeller({
    ...parsed.data,
    email,
    password: hashPassword(plainPassword),
  });
  await sendSellerWelcomeEmail({
    to: seller.email,
    sellerName: seller.name,
    password: plainPassword,
  });
  // Self-signup signs the new seller straight in; an admin creating a seller does not.
  const token = isAdmin(req) ? undefined : signToken({ role: "seller", id: seller.id });
  res.status(201).json({ ...serializeSeller(seller), token });
}

export async function updateSellerHandler(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid seller id" });

  const parsed = updateSellerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const existing = await findSellerById(id);
  if (!existing) return res.status(404).json({ error: "Seller not found" });

  const { password, email, ...rest } = parsed.data;
  // Sellers change their own password through PUT /:id/password, which checks
  // the current password. A stolen session must not be able to set a new one
  // through the profile endpoint.
  if (password && !isAdmin(req)) {
    return res.status(403).json({ error: "Use the password form to change your password" });
  }
  const seller = await updateSeller(id, {
    ...rest,
    ...(email ? { email: normalizeEmail(email) } : {}),
    ...(password ? { password: hashPassword(password) } : {}),
  });
  if (password) {
    await sendSellerPasswordChangedEmail({
      to: seller.email,
      sellerName: seller.name,
      changedBy: "an administrator",
    });
  }
  res.json(serializeSeller(seller));
}

export async function deleteSellerHandler(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid seller id" });

  const existing = await findSellerById(id);
  if (!existing) return res.status(404).json({ error: "Seller not found" });

  const boatCount = await countSellerBoats(id);
  if (boatCount > 0) {
    const label = boatCount === 1 ? "1 linked boat" : `${boatCount} linked boats`;
    return res.status(409).json({
      error: `This seller has ${label}, including any drafts or archived listings. Remove or reassign these boats before deleting the seller.`,
    });
  }

  await deleteSeller(id);

  if (existing.avatarUrl) {
    const abs = resolveUpload(existing.avatarUrl);
    if (abs) {
      try {
        fs.unlinkSync(abs);
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
          console.error("Could not remove seller avatar", abs, err);
        }
      }
    }
  }

  res.status(204).send();
}

export async function changeSellerPasswordHandler(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid seller id" });

  const parsed = changeSellerPasswordSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const existing = await findSellerById(id);
  if (!existing) return res.status(404).json({ error: "Seller not found" });

  if (!existing.password || !verifyPassword(parsed.data.currentPassword, existing.password)) {
    return res.status(400).json({ error: "Current password is incorrect" });
  }

  await updateSeller(id, { password: hashPassword(parsed.data.newPassword) });
  await sendSellerPasswordChangedEmail({
    to: existing.email,
    sellerName: existing.name,
    changedBy: "you",
  });
  res.status(204).send();
}

export async function uploadSellerAvatarHandler(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid seller id" });

  const existing = await findSellerById(id);
  if (!existing) return res.status(404).json({ error: "Seller not found" });

  const file = req.file;
  if (!file) return res.status(400).json({ error: "No avatar file was uploaded" });

  const seller = await updateSeller(id, { avatarUrl: `/uploads/sellers/${file.filename}` });
  res.json(serializeSeller(seller));
}

export async function updateSellerStatusHandler(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid seller id" });

  const parsed = updateSellerStatusSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const existing = await findSellerById(id);
  if (!existing) return res.status(404).json({ error: "Seller not found" });

  const seller = await updateSeller(id, { status: parsed.data.status });
  res.json(serializeSeller(seller));
}

export async function sellerLoginHandler(req: Request, res: Response) {
  const parsed = sellerLoginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const seller = await findSellerByEmail(parsed.data.email);
  if (!seller || !seller.password || !verifyPassword(parsed.data.password, seller.password)) {
    return res.status(401).json({ error: "Invalid email or password" });
  }
  res.json({ ...serializeSeller(seller), token: signToken({ role: "seller", id: seller.id }) });
}

// Always 204 — don't reveal whether the email exists.
export async function forgotSellerPasswordHandler(req: Request, res: Response) {
  const parsed = forgotSellerPasswordSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const seller = await findSellerByEmail(parsed.data.email.trim());

  if (seller) {
    const rawToken = randomBytes(32).toString("hex");
    await updateSeller(seller.id, {
      passwordResetToken: hashResetToken(rawToken),
      passwordResetExpires: new Date(Date.now() + RESET_TOKEN_TTL_MS),
    });
    const resetUrl = `${publicSiteOrigin()}/seller-portal/reset-password?token=${encodeURIComponent(rawToken)}`;
    const sent = await sendSellerPasswordResetEmail({
      to: seller.email,
      sellerName: seller.name,
      resetUrl,
    });
    if (!sent) console.error("Seller password reset email was not delivered.");
  }

  res.status(204).send();
}

export async function resetSellerPasswordHandler(req: Request, res: Response) {
  const parsed = resetSellerPasswordSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const tokenHash = hashResetToken(parsed.data.token);
  const seller = await findSellerByPasswordResetToken(tokenHash);
  if (!seller || !seller.passwordResetExpires || seller.passwordResetExpires.getTime() < Date.now()) {
    return res.status(400).json({ error: "This reset link is invalid or has expired. Please request a new one." });
  }

  await updateSeller(seller.id, {
    password: hashPassword(parsed.data.password),
    passwordResetToken: null,
    passwordResetExpires: null,
  });
  await sendSellerPasswordChangedEmail({
    to: seller.email,
    sellerName: seller.name,
    changedBy: "you",
  });
  res.status(204).send();
}
