import { Router } from "express";
import { adminLoginHandler, changeAdminPasswordHandler, updateAdminHandler } from "../controllers/admin.controller";

export const adminRouter = Router();

adminRouter.post("/login", adminLoginHandler);
adminRouter.put("/:id", updateAdminHandler);
adminRouter.put("/:id/password", changeAdminPasswordHandler);
