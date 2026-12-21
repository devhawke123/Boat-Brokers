import "dotenv/config";
import "./lib/zodErrorMap";
import path from "path";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { boatsRouter } from "./routes/boats";
import { blogsRouter } from "./routes/blogs";
import { sellersRouter } from "./routes/sellers";
import { boatListingsRouter } from "./routes/boatListings";
import { adminRouter } from "./routes/admin";
import { dashboardStatsRouter } from "./routes/dashboardStats";
import { availabilityRouter } from "./routes/availability";
import { bookingsRouter } from "./routes/bookings";
import { buyersRouter } from "./routes/buyers";
import { leadsRouter } from "./routes/leads";
import { salesRouter } from "./routes/sales";
import { blogAdminRouter } from "./routes/blogAdmin";
import { contactRouter } from "./routes/contact";
import { valuationRouter } from "./routes/valuation";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { prisma } from "./lib/prisma";
import { assertAuthConfigured } from "./lib/authToken";

assertAuthConfigured();

const app = express();
const port = process.env.PORT || 4000;
// nginx is the only hop in front of this process.
app.set("trust proxy", 1);
const imagesRoot = path.resolve(__dirname, "..", "..", "boat brokers product images");
const blogImagesRoot = path.resolve(__dirname, "..", "..", "bb-blogs");
const uploadsRoot = path.resolve(__dirname, "..", "uploads");

// Supports a comma-separated list (e.g. "https://example.com,https://www.example.com")
// so production can allow multiple origins without changing single-origin behavior.
const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: allowedOrigins.length > 1 ? allowedOrigins : allowedOrigins[0] }));
app.use(morgan("dev"));
app.use(express.json());

app.get("/api/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok" });
  } catch {
    res.status(503).json({ status: "db_unavailable" });
  }
});

app.use("/api/boats", boatsRouter);
app.use("/api/blogs", blogsRouter);
app.use("/api/sellers", sellersRouter);
app.use("/api/listings", boatListingsRouter);
app.use("/api/admin", adminRouter);
app.use("/api/admin", dashboardStatsRouter);
app.use("/api/availability-slots", availabilityRouter);
app.use("/api/bookings", bookingsRouter);
app.use("/api/buyers", buyersRouter);
app.use("/api/leads", leadsRouter);
app.use("/api/sales", salesRouter);
app.use("/api/admin/blogs", blogAdminRouter);
app.use("/api/contact", contactRouter);
app.use("/api/valuation", valuationRouter);
app.use("/media", express.static(imagesRoot));
app.use("/media/blogs", express.static(blogImagesRoot));
app.use("/uploads", express.static(uploadsRoot));

app.use("/api", notFoundHandler);
app.use(errorHandler);

app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
