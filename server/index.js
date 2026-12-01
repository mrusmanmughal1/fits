require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const mongoSanitize = require("express-mongo-sanitize");
const swaggerUi = require("swagger-ui-express");
const swaggerSpec = require("./utils/swagger");
const productsRoutes = require("./routes/products");
const reviewsRoutes = require("./routes/reviews");
const cartRoutes = require("./routes/cart");
const authRoutes = require("./routes/auth");
const usersRoutes = require("./routes/users");
const categoriesRoutes = require("./routes/categories");
const ordersRoutes = require("./routes/orders");
const couponsRoutes = require("./routes/coupons");
const adminRoutes = require("./routes/admin");
const authenticate = require("./middleware/auth");
const requireAdmin = require("./middleware/requireAdmin");
const errorHandler = require("./middleware/errorHandler");
const db = require("./db");

const app = express();

// Trust Vercel / reverse proxy headers (needed for secure cookies & rate limiting)
app.set("trust proxy", 1);

// Build allowed CORS origins from env (supports comma-separated list)
const rawOrigins = [
  process.env.CORS_ORIGIN,
  process.env.FRONTEND_URL,
  process.env.APP_URL,
  "http://localhost:3003",
  "http://localhost:3000",
]
  .filter(Boolean)
  .flatMap((entry) => entry.split(","))
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

const allowedOrigins = new Set(rawOrigins);

app.use(
  cors({
    origin(origin, callback) {
      // Allow server-to-server requests, curl, and health checks with no Origin header
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/$/, "");
      if (allowedOrigins.has(normalized)) {
        return callback(null, true);
      }
      // Optionally allow Vercel preview deployments
      if (
        process.env.ALLOW_VERCEL_PREVIEWS === "true" &&
        /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalized)
      ) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
  }),
);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);
app.use(express.json({ limit: "5mb" }));

// Lightweight cookie parser (zero dependencies) so req.cookies works on refresh/logout
app.use((req, _res, next) => {
  req.cookies = {};
  const header = req.headers.cookie;
  if (header) {
    for (const pair of header.split(";")) {
      const idx = pair.indexOf("=");
      if (idx > -1) {
        const key = pair.slice(0, idx).trim();
        const val = pair.slice(idx + 1).trim();
        try {
          req.cookies[key] = decodeURIComponent(val);
        } catch {
          req.cookies[key] = val;
        }
      }
    }
  }
  next();
});

app.use(
  mongoSanitize({
    replaceWith: "_",
  }),
);

// Health check routes (no DB required)
app.get("/", (_req, res) => {
  res.json({ status: "ok", service: "fits-api", docs: "/api-docs" });
});

app.get("/api/v1/health", async (_req, res) => {
  try {
    await db.connect();
    res.json({ status: "ok", database: "connected" });
  } catch (err) {
    res.status(500).json({ status: "error", message: err.message });
  }
});

// Swagger Documentation Route
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Ensure MongoDB connection is established before handling API requests (serverless-safe)
app.use("/api", async (_req, _res, next) => {
  try {
    await db.connect();
    next();
  } catch (err) {
    next(err);
  }
});

app.use("/api/v1/products", productsRoutes);
app.use("/api/v1/products/:productId/reviews", reviewsRoutes);
app.use("/api/v1/cart", cartRoutes);
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/users", usersRoutes);
app.use("/api/v1/categories", categoriesRoutes);
app.use("/api/v1/orders", ordersRoutes);
app.use("/api/v1/coupons", couponsRoutes);

// Admin routes
app.use("/api/v1/admin", authenticate, requireAdmin, adminRoutes);

// Error handler middleware
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

// Only start an HTTP server when running locally (Vercel uses the exported app handler)
if (!process.env.VERCEL && require.main === module) {
  (async () => {
    try {
      await db.connect();
      console.log("Connected to MongoDB");
      app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
    } catch (err) {
      console.error("Failed to connect to MongoDB", err);
      process.exit(1);
    }
  })();

  process.on("SIGINT", async () => {
    await db.mongoose.disconnect();
    process.exit(0);
  });
}

module.exports = app;
