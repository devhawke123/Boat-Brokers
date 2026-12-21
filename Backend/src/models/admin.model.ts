import type { Prisma } from "@prisma/client";
import { normalizeEmail } from "../lib/normalizeEmail";
import { prisma } from "../lib/prisma";

export async function findAdminByEmail(email: string) {
  const trimmed = email.trim();
  const normalized = normalizeEmail(email);
  return (
    (await prisma.admin.findUnique({ where: { email: normalized } })) ??
    (normalized === trimmed ? null : await prisma.admin.findUnique({ where: { email: trimmed } }))
  );
}

export function findAdminById(id: number) {
  return prisma.admin.findUnique({ where: { id } });
}

export function updateAdmin(id: number, data: Prisma.AdminUpdateInput) {
  return prisma.admin.update({ where: { id }, data });
}

export function findAdminByPasswordResetToken(passwordResetToken: string) {
  return prisma.admin.findFirst({ where: { passwordResetToken } });
}
