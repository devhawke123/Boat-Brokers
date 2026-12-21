import { requireSelfAdmin } from "../middleware/auth";
import { rateLimit } from "../middleware/rateLimit";
import { Router } from "express";
import {
  adminLoginHandler,
  changeAdminPasswordHandler,
  forgotAdminPasswordHandler,
  resetAdminPasswordHandler,
  updateAdminHandler,
} from "../controllers/admin.controller";

export const adminRouter = Router();

const authAttemptLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, keyPrefix: "admin-auth" });

adminRouter.post("/login", authAttemptLimit, adminLoginHandler);
adminRouter.post("/forgot-password", authAttemptLimit, forgotAdminPasswordHandler);
adminRouter.post("/reset-password", authAttemptLimit, resetAdminPasswordHandler);
adminRouter.put("/:id", requireSelfAdmin, updateAdminHandler);
adminRouter.put("/:id/password", requireSelfAdmin, changeAdminPasswordHandler);
