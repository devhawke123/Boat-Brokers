import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";

export function findAllSellers() {
  return prisma.seller.findMany({ orderBy: { id: "asc" } });
}

export function findSellerById(id: number) {
  return prisma.seller.findUnique({ where: { id } });
}

export async function findSellerByEmail(email: string) {
  const trimmed = email.trim();
  const normalized = trimmed.toLowerCase();
  return (
    (await prisma.seller.findUnique({ where: { email: normalized } })) ??
    (normalized === trimmed ? null : await prisma.seller.findUnique({ where: { email: trimmed } }))
  );
}

export function findSellerByPasswordResetToken(passwordResetToken: string) {
  return prisma.seller.findFirst({ where: { passwordResetToken } });
}

export function createSeller(data: Prisma.SellerCreateInput) {
  return prisma.seller.create({ data });
}

export function updateSeller(id: number, data: Prisma.SellerUpdateInput) {
  return prisma.seller.update({ where: { id }, data });
}

export function countSellerBoats(sellerId: number) {
  return prisma.boat.count({ where: { sellerId } });
}

export function deleteSeller(id: number) {
  return prisma.seller.delete({ where: { id } });
}
