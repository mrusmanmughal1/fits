const jwt = require("jsonwebtoken");
const User = require("../models/User");

const JWT_SECRET = process.env.JWT_SECRET || "secret";

/**
 * Middleware that silently resolves a JWT token if present.
 * Does NOT block unauthenticated requests – req.user will simply be undefined.
 */
async function optionalAuth(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) return next();

  const token = auth.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(payload.id).select("-password");
    if (user) req.user = user;
  } catch {
    // Invalid token – just ignore it, continue as guest
  }
  next();
}

module.exports = optionalAuth;
