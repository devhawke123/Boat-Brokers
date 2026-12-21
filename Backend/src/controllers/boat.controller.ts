import type { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import fs from "fs";
import path from "path";
import {
  MAX_FEATURED_BOATS,
  countBoatSales,
  countFeaturedBoats,
  createBoatWithListing,
  findAllBoats,
  findBoatById,
  permanentlyDeleteBoat,
  restoreBoat,
  softDeleteBoat,
  updateBoat,
} from "../models/boat.model";
import { createBoatSchema, updateBoatSchema } from "../schemas/boat.schema";
import { serializeBoat, serializePublicBoat } from "../views/boat.view";
import { canAccessSeller, isAdmin } from "../middleware/auth";
import { serializeListing } from "../views/boatListing.view";
import { sendAdminEmail, sendBoatSoldEmail, sendListingSubmittedEmail } from "../lib/email";
import { prisma } from "../lib/prisma";

export async function listBoats(req: Request, res: Response) {
  const admin = isAdmin(req);
  const includeDeleted = admin && req.query.includeDeleted === "true";
  const boats = await findAllBoats({ includeDeleted });
  res.json(boats.map(admin ? serializeBoat : serializePublicBoat));
}

export async function getBoat(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid boat id" });

  const includeDeleted = isAdmin(req) && req.query.includeDeleted === "true";
  const boat = await findBoatById(id, { includeDeleted });
  if (!boat) return res.status(404).json({ error: "Boat not found" });
  // Public list already hides unapproved listings; the detail route must match
  // or a guessed numeric id would expose a pending or rejected boat.
  if (!canAccessSeller(req, boat.sellerId)) {
    const listing = await prisma.boatListing.findFirst({
      where: { boatId: boat.id },
      select: { status: true },
    });
    if (listing && listing.status !== "APPROVED") return res.status(404).json({ error: "Boat not found" });
  }
  res.json(canAccessSeller(req, boat.sellerId) ? serializeBoat(boat) : serializePublicBoat(boat));
}

export async function deleteBoatHandler(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid boat id" });

  const existing = await findBoatById(id, { includeDeleted: true });
  if (!existing) return res.status(404).json({ error: "Boat not found" });

  const boat = await softDeleteBoat(id);
  res.json(serializeBoat(boat));
}

const uploadsRoot = path.resolve(__dirname, "..", "..", "uploads");

// Stored paths look like "/uploads/boats/abc.jpg" — resolve them under uploads/
// and refuse anything that would escape it.
function resolveUpload(stored: string) {
  if (!stored.startsWith("/uploads/")) return null;
  const abs = path.resolve(uploadsRoot, stored.slice("/uploads/".length));
  return abs.startsWith(uploadsRoot + path.sep) ? abs : null;
}

// Admin-only "Delete permanently" on the Deleted tab. Irreversible, so it only
// applies to boats that are already soft-deleted, and never to a boat with
// recorded sales (those rows would be cascade-deleted with it).
export async function purgeBoatHandler(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid boat id" });

  const existing = await findBoatById(id, { includeDeleted: true });
  if (!existing) return res.status(404).json({ error: "Boat not found" });
  if (!existing.isDeleted) {
    return res.status(400).json({ error: "Delete the boat first — only deleted boats can be permanently deleted." });
  }
  if ((await countBoatSales(id)) > 0) {
    return res.status(409).json({ error: "This boat has recorded sales, so it can't be permanently deleted." });
  }

  const orphanedPaths = await permanentlyDeleteBoat(id);
  for (const stored of orphanedPaths) {
    const abs = resolveUpload(stored);
    if (!abs) continue;
    try {
      fs.unlinkSync(abs);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") console.error("Could not remove upload", abs, err);
    }
  }

  res.json({ id });
}

export async function restoreBoatHandler(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid boat id" });

  const existing = await findBoatById(id, { includeDeleted: true });
  if (!existing) return res.status(404).json({ error: "Boat not found" });

  const boat = await restoreBoat(id);
  res.json(serializeBoat(boat));
}

export async function createBoatHandler(req: Request, res: Response) {
  const parsed = createBoatSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  // Sellers can only create boats for themselves, and never skip admin approval.
  if (!isAdmin(req)) {
    parsed.data.sellerId = req.auth!.id;
    parsed.data.adminCreated = false;
  }

  // `customFields` must be destructured out: `...specs` is spread straight into
  // prisma.boat.create, and it's a relation rather than a column on Boat.
  const {
    sellerId,
    name,
    price,
    sellTimeline,
    contactTime,
    listerType,
    additionalNotes,
    agreedToContact,
    adminCreated,
    customFields,
    ...specs
  } = parsed.data;

  const files = (req.files as { photos?: Express.Multer.File[]; brochure?: Express.Multer.File[] } | undefined) ?? {};
  const imagePaths = (files.photos ?? []).map((file) => `/uploads/boats/${file.filename}`);
  const brochureFile = files.brochure?.[0];
  const brochureUrl = brochureFile ? `/uploads/brochures/${brochureFile.filename}` : undefined;

  const { boat, listing } = await createBoatWithListing(
    sellerId,
    {
      name,
      boatName: name,
      cost: price ? `£${Number(price).toLocaleString("en-GB")}` : "",
      price: price ?? null,
      imageUrl: imagePaths[0] ?? null,
      brochureUrl: brochureUrl ?? null,
      ...specs,
    },
    imagePaths,
    { sellTimeline, contactTime, listerType, additionalNotes, agreedToContact },
    customFields ?? [],
    adminCreated ? "APPROVED" : undefined,
  );

  // Admin-created boats go straight live — nobody to notify.
  if (adminCreated) return res.status(201).json({ boat: serializeBoat(boat), listing: serializeListing(listing) });

  try {
    if (process.env.CONTACT_EMAIL) {
      const response = await sendAdminEmail({
        subject: `New Boat Published: ${boat.name}`,
        eyebrow: "New Listing",
        heading: `New boat submitted: ${boat.name}`,
        details: [
          { label: "Boat", value: boat.name },
          { label: "Seller", value: boat.seller.name },
          { label: "Email", value: boat.seller.email, href: `mailto:${boat.seller.email}` },
          { label: "Listing ID", value: String(listing.id) },
        ],
        replyTo: boat.seller.email,
        replyLabel: `Reply to ${boat.seller.name}`,
      });

      if (response.error) {
        console.error("Resend API Error object:", response.error);
      }
    } else {
      console.warn("Skipping publish email: CONTACT_EMAIL is not set in environment variables.");
    }
  } catch (err) {
    console.error("Exception during publish email send:", err);
  }

  await sendListingSubmittedEmail({
    to: boat.seller.email,
    sellerName: boat.seller.name,
    boatName: boat.name,
    status: listing.status,
  });

  res.status(201).json({ boat: serializeBoat(boat), listing: serializeListing(listing) });
}

export async function updateBoatHandler(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid boat id" });

  const existing = await findBoatById(id);
  if (!existing) return res.status(404).json({ error: "Boat not found" });
  if (!canAccessSeller(req, existing.sellerId)) return res.status(403).json({ error: "Not allowed" });

  const parsed = updateBoatSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  if (!isAdmin(req) && (parsed.data.isSold !== undefined || parsed.data.isUnderOffer !== undefined || parsed.data.isFeatured !== undefined)) {
    return res.status(403).json({ error: "Only an admin can change sale or featured status" });
  }

  const {
    customFields,
    mainImageId,
    mainNewPhotoIndex,
    keptImageIds,
    sellTimeline: _sellTimeline,
    contactTime: _contactTime,
    listerType: _listerType,
    additionalNotes: _additionalNotes,
    agreedToContact: _agreedToContact,
    ...boatFields
  } = parsed.data;

  const files = (req.files as { photos?: Express.Multer.File[]; brochure?: Express.Multer.File[] } | undefined) ?? {};
  const newImagePaths = (files.photos ?? []).map((file) => `/uploads/boats/${file.filename}`);
  const brochureFile = files.brochure?.[0];
  const newBrochureUrl = brochureFile ? `/uploads/brochures/${brochureFile.filename}` : undefined;

  if (keptImageIds !== undefined) {
    const existingIds = new Set(existing.images.map((image) => image.id));
    if (keptImageIds.some((imageId) => !existingIds.has(imageId))) {
      return res.status(400).json({ error: "One or more kept image ids are invalid for this boat." });
    }
  }

  // Map frontend field names to DB column names (same as createBoatHandler)
  const FIELD_MAP: Record<string, string> = {
    length: "lengthBeam",
    berths: "noOfBerths",
    stern: "sternType",
    steel: "steelSpec",
  };
  const mappedFields: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(boatFields)) {
    if (value === undefined) continue;
    mappedFields[FIELD_MAP[key] ?? key] = value;
  }

  // Featured boats: sold / under-offer boats can't be featured, and at most
  // MAX_FEATURED_BOATS boats may be featured at once.
  if (mappedFields.isFeatured === true) {
    const isSold = (mappedFields.isSold as boolean | undefined) ?? existing.isSold;
    const isUnderOffer = (mappedFields.isUnderOffer as boolean | undefined) ?? existing.isUnderOffer;
    if (isSold || isUnderOffer) {
      return res.status(400).json({ error: "Boats that are under offer or sold cannot be featured." });
    }
    if (!existing.isFeatured && (await countFeaturedBoats(id)) >= MAX_FEATURED_BOATS) {
      return res.status(400).json({ error: `You can only have ${MAX_FEATURED_BOATS} featured boats at a time.` });
    }
  }

  // If price is provided, also update cost string
  if (mappedFields.price !== undefined) {
    mappedFields.cost = `£${Number(mappedFields.price).toLocaleString("en-GB")}`;
  }

  // Keep name and boatName in sync
  if (mappedFields.name) mappedFields.boatName = mappedFields.name;

  const { boat, orphanedPaths } = await updateBoat(
    id,
    mappedFields as Prisma.BoatUncheckedUpdateInput,
    newImagePaths,
    newBrochureUrl,
    customFields,
    mainImageId,
    mainNewPhotoIndex !== undefined ? newImagePaths[mainNewPhotoIndex] : undefined,
    keptImageIds,
  );

  for (const stored of orphanedPaths) {
    const abs = resolveUpload(stored);
    if (!abs) continue;
    try {
      fs.unlinkSync(abs);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") console.error("Could not remove upload", abs, err);
    }
  }

  // Email only on the false -> true transition, not on every subsequent edit
  // of an already-sold boat.
  if (mappedFields.isSold === true && !existing.isSold) {
    await sendBoatSoldEmail({
      to: boat.seller.email,
      sellerName: boat.seller.name,
      boatName: boat.name,
    });
  }

  res.json(serializeBoat(boat));
}
