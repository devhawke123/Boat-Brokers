import { optionalAuth, requireAdmin, requireSelfOrAdmin } from "../middleware/auth";
import { rateLimit } from "../middleware/rateLimit";
import { Router } from "express";
import {
  changeSellerPasswordHandler,
  createSellerHandler,
  deleteSellerHandler,
  forgotSellerPasswordHandler,
  getSeller,
  listSellers,
  resetSellerPasswordHandler,
  sellerLoginHandler,
  updateSellerHandler,
  updateSellerStatusHandler,
  uploadSellerAvatarHandler,
} from "../controllers/seller.controller";
import { uploadSellerAvatar } from "../lib/upload";

export const sellersRouter = Router();

const authAttemptLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, keyPrefix: "seller-auth" });

sellersRouter.get("/", requireAdmin, listSellers);
sellersRouter.post("/login", authAttemptLimit, sellerLoginHandler);
sellersRouter.post("/forgot-password", authAttemptLimit, forgotSellerPasswordHandler);
sellersRouter.post("/reset-password", authAttemptLimit, resetSellerPasswordHandler);
sellersRouter.get("/:id", requireSelfOrAdmin, getSeller);
sellersRouter.post("/", optionalAuth, createSellerHandler);
sellersRouter.put("/:id", requireSelfOrAdmin, updateSellerHandler);
sellersRouter.delete("/:id", requireSelfOrAdmin, deleteSellerHandler);
sellersRouter.put("/:id/password", requireSelfOrAdmin, changeSellerPasswordHandler);
sellersRouter.patch("/:id/status", requireAdmin, updateSellerStatusHandler);

sellersRouter.post("/:id/avatar", requireSelfOrAdmin, (req, res, next) => {
  uploadSellerAvatar(req, res, (err: unknown) => {
    if (err) return res.status(400).json({ error: err instanceof Error ? err.message : "Upload failed" });
    uploadSellerAvatarHandler(req, res).catch(next);
  });
});
