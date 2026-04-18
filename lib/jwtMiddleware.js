import jwt from "jsonwebtoken";

/**
 * Optional auth middleware (DEFAULT EXPORT):
 * - If token exists and valid -> req.user = decoded
 * - Else -> req.user = null
 * - Never blocks request (controllers can decide)
 */
export default function authorizeUser(req, res, next) {
  const header = req.header("Authorization");

  if (!header || !header.startsWith("Bearer ")) {
    req.user = null;
    return next();
  }

  const token = header.replace("Bearer ", "").trim();

  if (!process.env.JWT_SECRET) {
    req.user = null;
    return next();
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if (err) {
      req.user = null;
      return next();
    }

    req.user = decoded; // {email, firstName, lastName, role, ...}
    return next();
  });
}

/**
 * Strict auth middleware:
 * - Blocks request if not logged in
 */
export function requireAuth(req, res, next) {
  authorizeUser(req, res, () => {
    if (!req.user) {
      return res.status(401).json({ message: "Unauthorized. Please log in." });
    }
    next();
  });
}

/**
 * Strict admin middleware:
 * - Blocks request if not admin
 */
export function requireAdmin(req, res, next) {
  authorizeUser(req, res, () => {
    if (!req.user || req.user.role !== "admin") {
      return res.status(403).json({ message: "Forbidden. Admins only." });
    }
    next();
  });
}