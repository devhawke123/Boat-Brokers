import type { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { hashPassword, verifyPassword } from "../lib/password";
import { sendAdminPasswordChangedEmail } from "../lib/email";
import { findAdminByEmail, findAdminById, updateAdmin } from "../models/admin.model";
import { adminLoginSchema, changeAdminPasswordSchema, updateAdminSchema } from "../schemas/admin.schema";
import { serializeAdmin } from "../views/admin.view";

export async function adminLoginHandler(req: Request, res: Response) {
  const parsed = adminLoginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const admin = await findAdminByEmail(parsed.data.email);
  if (!admin || !admin.password || !verifyPassword(parsed.data.password, admin.password)) {
    return res.status(401).json({ error: "Invalid email or password" });
  }
  res.json(serializeAdmin(admin));
}

export async function updateAdminHandler(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid admin id" });

  const parsed = updateAdminSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  if (!(await findAdminById(id))) return res.status(404).json({ error: "Admin not found" });

  try {
    res.json(serializeAdmin(await updateAdmin(id, parsed.data)));
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return res.status(409).json({ error: "That email address is already used by another admin" });
    }
    throw err;
  }
}

export async function changeAdminPasswordHandler(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid admin id" });

  const parsed = changeAdminPasswordSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const existing = await findAdminById(id);
  if (!existing) return res.status(404).json({ error: "Admin not found" });

  if (!existing.password || !verifyPassword(parsed.data.currentPassword, existing.password)) {
    return res.status(401).json({ error: "Current password is incorrect" });
  }

  await updateAdmin(id, { password: hashPassword(parsed.data.newPassword) });
  await sendAdminPasswordChangedEmail({ to: existing.email, adminName: existing.name });
  res.status(204).send();
}
