import type { Seller } from "@prisma/client";
import { toMediaUrl } from "../lib/media";

export function serializeSeller(seller: Seller) {
  const { password: _password, passwordResetToken: _token, passwordResetExpires: _expires, ...rest } = seller;
  return { ...rest, avatarUrl: toMediaUrl(seller.avatarUrl) };
}
