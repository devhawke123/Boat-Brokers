import { optionalAuth, requireAdmin, requireAuth } from "../middleware/auth";
import { Router } from "express";
import {
  createBoatHandler,
  deleteBoatHandler,
  getBoat,
  listBoats,
  purgeBoatHandler,
  restoreBoatHandler,
  updateBoatHandler,
} from "../controllers/boat.controller";
import { uploadBoatMedia } from "../lib/upload";

export const boatsRouter = Router();

boatsRouter.get("/", optionalAuth, listBoats);
boatsRouter.get("/:id", optionalAuth, getBoat);
boatsRouter.delete("/:id", requireAdmin, deleteBoatHandler);
boatsRouter.delete("/:id/permanent", requireAdmin, (req, res, next) => {
  purgeBoatHandler(req, res).catch(next);
});
boatsRouter.patch("/:id/restore", requireAdmin, restoreBoatHandler);

boatsRouter.post("/", requireAuth, (req, res, next) => {
  uploadBoatMedia(req, res, (err: unknown) => {
    if (err) return res.status(400).json({ error: err instanceof Error ? err.message : "Upload failed" });
    createBoatHandler(req, res).catch(next);
  });
});

boatsRouter.patch("/:id", requireAuth, (req, res, next) => {
  uploadBoatMedia(req, res, (err: unknown) => {
    if (err) return res.status(400).json({ error: err instanceof Error ? err.message : "Upload failed" });
    updateBoatHandler(req, res).catch(next);
  });
});

