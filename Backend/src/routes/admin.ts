import { Router } from "express";
import {
  adminLoginHandler,
  changeAdminPasswordHandler,
  forgotAdminPasswordHandler,
  resetAdminPasswordHandler,
  updateAdminHandler,
} from "../controllers/admin.controller";

export const adminRouter = Router();

adminRouter.post("/login", adminLoginHandler);
adminRouter.post("/forgot-password", forgotAdminPasswordHandler);
adminRouter.post("/reset-password", resetAdminPasswordHandler);
adminRouter.put("/:id", updateAdminHandler);
adminRouter.put("/:id/password", changeAdminPasswordHandler);
