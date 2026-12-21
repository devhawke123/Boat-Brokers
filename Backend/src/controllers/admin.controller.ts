import type { Request, Response } from "express";
import { createHash, randomBytes } from "crypto";
import { Prisma } from "@prisma/client";
import { hashPassword, verifyPassword } from "../lib/password";
import { sendAdminEmailChangedEmail, sendAdminPasswordChangedEmail, sendAdminPasswordResetEmail } from "../lib/email";
import { publicSiteOrigin } from "../lib/publicOrigin";
import { findAdminByEmail, findAdminById, findAdminByPasswordResetToken, updateAdmin } from "../models/admin.model";
import {
  adminLoginSchema,
  changeAdminPasswordSchema,
  forgotAdminPasswordSchema,
  resetAdminPasswordSchema,
  updateAdminSchema,
} from "../schemas/admin.schema";
import { serializeAdmin } from "../views/admin.view";
import { signToken } from "../lib/authToken";
import { normalizeEmail } from "../lib/normalizeEmail";

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

function hashResetToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function adminLoginHandler(req: Request, res: Response) {
  const parsed = adminLoginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const admin = await findAdminByEmail(parsed.data.email);
  if (!admin || !admin.password || !verifyPassword(parsed.data.password, admin.password)) {
    return res.status(401).json({ error: "Invalid email or password" });
  }
  res.json({ ...serializeAdmin(admin), token: signToken({ role: "admin", id: admin.id }) });
}

export async function updateAdminHandler(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid admin id" });

  const parsed = updateAdminSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const existing = await findAdminById(id);
  if (!existing) return res.status(404).json({ error: "Admin not found" });

  let admin;
  try {
    admin = await updateAdmin(id, {
      ...parsed.data,
      ...(parsed.data.email ? { email: normalizeEmail(parsed.data.email) } : {}),
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return res.status(409).json({ error: "That email address is already used by another admin" });
    }
    throw err;
  }
  if (admin.email.toLowerCase() !== existing.email.toLowerCase()) {
    await sendAdminEmailChangedEmail({ to: existing.email, adminName: admin.name, newEmail: admin.email });
  }
  res.json(serializeAdmin(admin));
}

export async function changeAdminPasswordHandler(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid admin id" });

  const parsed = changeAdminPasswordSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const existing = await findAdminById(id);
  if (!existing) return res.status(404).json({ error: "Admin not found" });

  if (!existing.password || !verifyPassword(parsed.data.currentPassword, existing.password)) {
    return res.status(400).json({ error: "Current password is incorrect" });
  }

  await updateAdmin(id, { password: hashPassword(parsed.data.newPassword) });
  await sendAdminPasswordChangedEmail({ to: existing.email, adminName: existing.name });
  res.status(204).send();
}

// Always 204 — don't reveal whether the email belongs to an admin. The reset
// link is only ever emailed to CONTACT_EMAIL (see sendAdminPasswordResetEmail);
// without it set, admin resets are off.
export async function forgotAdminPasswordHandler(req: Request, res: Response) {
  const parsed = forgotAdminPasswordSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const contactEmail = process.env.CONTACT_EMAIL?.trim();
  if (!contactEmail) {
    console.warn("Admin password reset requested but CONTACT_EMAIL is not set; no email sent.");
    return res.status(204).send();
  }

  const admin = await findAdminByEmail(parsed.data.email);
  if (admin) {
    const rawToken = randomBytes(32).toString("hex");
    await updateAdmin(admin.id, {
      passwordResetToken: hashResetToken(rawToken),
      passwordResetExpires: new Date(Date.now() + RESET_TOKEN_TTL_MS),
    });
    const sent = await sendAdminPasswordResetEmail({
      to: contactEmail,
      adminName: admin.name,
      adminEmail: admin.email,
      resetUrl: `${publicSiteOrigin()}/admin-portal/reset-password?token=${encodeURIComponent(rawToken)}`,
    });
    if (!sent) console.error("Admin password reset email was not delivered.");
  }
  res.status(204).send();
}

export async function resetAdminPasswordHandler(req: Request, res: Response) {
  const parsed = resetAdminPasswordSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const admin = await findAdminByPasswordResetToken(hashResetToken(parsed.data.token));
  if (!admin || !admin.passwordResetExpires || admin.passwordResetExpires.getTime() < Date.now()) {
    return res.status(400).json({ error: "This reset link is invalid or has expired. Please request a new one." });
  }

  await updateAdmin(admin.id, {
    password: hashPassword(parsed.data.password),
    passwordResetToken: null,
    passwordResetExpires: null,
  });
  await sendAdminPasswordChangedEmail({ to: admin.email, adminName: admin.name });
  res.status(204).send();
}
