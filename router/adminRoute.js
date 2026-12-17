const express = require("express");
const adminRouter = express.Router();
const { ROLES, authenticate, requireRole } = require("../Authentication/Auth");
const { logoutBlogger } = require("../controller/userController");

const {
  dashboard,
  managePosts,
  deletePost,
  manageBlogger,
  deleteBlogger,
  editBlogger
} = require("../controller/AdminController");

const adminOnly = [authenticate, requireRole(ROLES.ADMIN)];

//Admin desh and Admin API

adminRouter.get("/dashboard", adminOnly, dashboard);
adminRouter.get("/posts", adminOnly, managePosts);
adminRouter.delete("/posts/:id", adminOnly, deletePost);
adminRouter.get("/ManageBlogger", adminOnly, manageBlogger);
adminRouter.post("/logoutAdmin", logoutBlogger);

adminRouter.delete("/Blogger/:id", adminOnly, deleteBlogger);
adminRouter.post("/editBlogger/:id", adminOnly, editBlogger);

module.exports = adminRouter;
