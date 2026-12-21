import type { Request, Response } from "express";
import {
  addListingComment,
  createListing,
  deleteListing,
  findAllListings,
  findListingById,
  updateListingStatus,
  updateListingPreferences,
} from "../models/boatListing.model";
import {
  createBoatListingSchema,
  createListingCommentSchema,
  updateListingStatusSchema,
  updateListingPreferencesSchema,
} from "../schemas/boatListing.schema";
import { serializeListing } from "../views/boatListing.view";
import { sendListingSubmittedEmail } from "../lib/email";
import { canAccessSeller, isAdmin } from "../middleware/auth";
import { prisma } from "../lib/prisma";

export async function listListings(req: Request, res: Response) {
  const listings = await findAllListings(isAdmin(req) ? undefined : req.auth!.id);
  res.json(listings.map(serializeListing));
}

export async function getListing(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid listing id" });

  const listing = await findListingById(id);
  if (!listing || !canAccessSeller(req, listing.sellerId)) return res.status(404).json({ error: "Listing not found" });
  res.json(serializeListing(listing));
}

export async function createListingHandler(req: Request, res: Response) {
  const parsed = createBoatListingSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { boatId, sellerId, ...preferences } = parsed.data;
  if (!canAccessSeller(req, sellerId)) return res.status(403).json({ error: "Not allowed" });
  const boat = await prisma.boat.findUnique({ where: { id: boatId }, select: { sellerId: true } });
  if (!boat || boat.sellerId !== sellerId) return res.status(400).json({ error: "Boat does not belong to this seller" });
  const listing = await createListing(boatId, sellerId, preferences);
  res.status(201).json(serializeListing(listing));
}

export async function deleteListingHandler(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid listing id" });

  const existing = await findListingById(id);
  if (!existing || !canAccessSeller(req, existing.sellerId)) return res.status(404).json({ error: "Listing not found" });

  await deleteListing(id);
  res.status(204).send();
}

export async function updateListingStatusHandler(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid listing id" });

  const parsed = updateListingStatusSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const existing = await findListingById(id);
  if (!existing) return res.status(404).json({ error: "Listing not found" });
  if (existing.boat.isDeleted) {
    return res.status(409).json({ error: "This boat has been deleted and its listing status can no longer be changed" });
  }

  const listing = await updateListingStatus(id, parsed.data.status);

  await sendListingSubmittedEmail({
    to: listing.seller.email,
    sellerName: listing.seller.name,
    boatName: listing.boat.name,
    status: listing.status,
  });

  res.json(serializeListing(listing));
}

export async function updateListingPreferencesHandler(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid listing id" });

  const parsed = updateListingPreferencesSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const existing = await findListingById(id);
  if (!existing || !canAccessSeller(req, existing.sellerId)) return res.status(404).json({ error: "Listing not found" });

  const listing = await updateListingPreferences(id, parsed.data);
  res.json(serializeListing(listing));
}

export async function addListingCommentHandler(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid listing id" });

  const parsed = createListingCommentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const listing = await findListingById(id);
  if (!listing || !canAccessSeller(req, listing.sellerId)) return res.status(404).json({ error: "Listing not found" });

  const { content, author, parentId } = parsed.data;
  // Who wrote it comes from the token, not the request body.
  const fromSeller = req.auth!.role === "seller";
  if (parentId !== undefined && !listing.comments.some((comment) => comment.id === parentId)) {
    return res.status(400).json({ error: "Comment being replied to was not found on this listing" });
  }

  const comment = await addListingComment(id, content, author, { parentId, fromSeller });
  res.status(201).json(comment);
}
