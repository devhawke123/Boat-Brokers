import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";

export function findAdminByEmail(email: string) {
  return prisma.admin.findUnique({ where: { email } });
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
