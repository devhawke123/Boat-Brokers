import { requireAdmin, requireAuth } from "../middleware/auth";
import { Router } from "express";
import {
  addListingCommentHandler,
  createListingHandler,
  deleteListingHandler,
  getListing,
  listListings,
  updateListingStatusHandler,
  updateListingPreferencesHandler,
} from "../controllers/boatListing.controller";

export const boatListingsRouter = Router();
// Sellers only reach their own listings; enforced in the controller.
boatListingsRouter.use(requireAuth);

boatListingsRouter.get("/", listListings);
boatListingsRouter.get("/:id", getListing);
boatListingsRouter.post("/", createListingHandler);
boatListingsRouter.delete("/:id", deleteListingHandler);
boatListingsRouter.patch("/:id/status", requireAdmin, updateListingStatusHandler);
boatListingsRouter.patch("/:id/preferences", updateListingPreferencesHandler);
boatListingsRouter.post("/:id/comments", addListingCommentHandler);
