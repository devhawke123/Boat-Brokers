import type { NextFunction, Request, Response } from "express";
import { verifyToken, type AuthClaims } from "../lib/authToken";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthClaims;
    }
  }
}

function readClaims(req: Request): AuthClaims | null {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  return verifyToken(header.slice(7).trim());
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const claims = readClaims(req);
  if (!claims) return res.status(401).json({ error: "Please sign in to continue" });
  req.auth = claims;
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (req.auth!.role !== "admin") return res.status(403).json({ error: "Not allowed" });
    next();
  });
}

// Sets req.auth when a valid token is present but never rejects (public routes that behave differently for admins).
export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  req.auth = readClaims(req) ?? undefined;
  next();
}

export const isAdmin = (req: Request) => req.auth?.role === "admin";

// True when the caller is an admin, or the seller who owns `sellerId`.
export const canAccessSeller = (req: Request, sellerId: number) =>
  isAdmin(req) || (req.auth?.role === "seller" && req.auth.id === sellerId);

// For seller routes keyed by :id (the seller's own numeric id).
export function requireSelfOrAdmin(req: Request, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (!canAccessSeller(req, Number(req.params.id))) return res.status(403).json({ error: "Not allowed" });
    next();
  });
}

// Admins may only edit their own admin record.
export function requireSelfAdmin(req: Request, res: Response, next: NextFunction) {
  requireAdmin(req, res, () => {
    if (req.auth!.id !== Number(req.params.id)) return res.status(403).json({ error: "Not allowed" });
    next();
  });
}
