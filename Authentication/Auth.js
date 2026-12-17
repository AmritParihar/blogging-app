const path = require("path");
const jwt = require("jsonwebtoken");
const { isValidObjectId } = require("mongoose");
const User = require("../DB connection/Models/UserModel");

// Role ids stored in user.role_id
const ROLES = { ADMIN: 1, BLOGGER: 2 };

const secretFor = (roleId) => {
  if (roleId === ROLES.ADMIN) return process.env.ADMIN_SECRET_KEY;
  if (roleId === ROLES.BLOGGER) return process.env.BLOGGER_SECRET_KEY;
  return null;
};

// Returns { user } for a valid token, otherwise { status, message }.
// The role always comes from the database, never from the token.
const checkToken = async (token) => {
  const decoded = jwt.decode(token);
  if (!decoded || typeof decoded.userId !== "string" || !isValidObjectId(decoded.userId)) {
    return { status: 401, message: "Invalid token" };
  }

  const user = await User.findById(decoded.userId);
  if (!user) return { status: 401, message: "User not found" };

  const secretKey = secretFor(user.role_id);
  if (!secretKey) return { status: 403, message: "Unauthorized: Invalid user role" };

  try {
    jwt.verify(token, secretKey);
  } catch (err) {
    return { status: 401, message: "Invalid or expired token" };
  }

  if (user.status === "Inactive") {
    return { status: 403, message: "Account is inactive" };
  }
  return { user };
};

// API: requires a valid "Authorization: Bearer <token>" header
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers["authorization"];
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res
        .status(401)
        .json({ message: "Unauthorized: No token provided or wrong format" });
    }

    const token = authHeader.split(" ")[1];
    const { user, status, message } = await checkToken(token);
    if (!user) return res.status(status).json({ message });

    req.user = user;
    req.userId = user.id;
    req.token = token;
    next();
  } catch (err) {
    console.error("Error in authentication:", err);
    return res.status(500).json({ message: "Server error" });
  }
};

// API: allow only the given roles. Must run after authenticate.
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role_id)) {
    return res
      .status(403)
      .json({ message: "Forbidden: You do not have access to this resource" });
  }
  next();
};

// Pages: each dashboard folder opens only for its own role
const PAGE_ROLES = {
  admindeshboard: ROLES.ADMIN,
  bloggerdeshboad: ROLES.BLOGGER,
};
const HOME_PAGES = {
  [ROLES.ADMIN]: "/AdminDeshboard/AdminDesh.html",
  [ROLES.BLOGGER]: "/BloggerDeshboad/BloggerHome.html",
};

const guardPages = async (req, res, next) => {
  try {
    // Normalise first, so "//AdminDeshboard" or "/x/../AdminDeshboard" cannot skip the check
    let pagePath;
    try {
      pagePath = decodeURIComponent(req.path);
    } catch (err) {
      return res.status(400).send("Bad request");
    }
    const folder = path.posix
      .normalize(pagePath.replace(/\\/g, "/"))
      .split("/")
      .filter(Boolean)[0];
    const name = (folder || "").toLowerCase();
    const requiredRole = PAGE_ROLES[name];
    const isLoginPage = !name || name === "login.html";
    if (!requiredRole && !isLoginPage) return next();

    // Do not let the browser show a saved copy after logout
    res.set("Cache-Control", "no-store");

    const token = req.cookies.authToken;
    const { user } = token ? await checkToken(token) : {};
    if (isLoginPage) {
      // Already logged in: go straight to the right dashboard
      return user ? res.redirect(HOME_PAGES[user.role_id]) : next();
    }
    if (!user) return res.redirect("/login.html");
    if (user.role_id !== requiredRole) return res.redirect(HOME_PAGES[user.role_id]);
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = { ROLES, HOME_PAGES, authenticate, requireRole, guardPages };
