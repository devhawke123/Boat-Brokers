import { requireAdmin } from "../middleware/auth";
import { Router } from "express";
import { createSlotHandler, deleteSlotHandler, listSlots } from "../controllers/availability.controller";

export const availabilityRouter = Router();

availabilityRouter.get("/", listSlots);
availabilityRouter.post("/", requireAdmin, createSlotHandler);
availabilityRouter.delete("/:id", requireAdmin, deleteSlotHandler);
