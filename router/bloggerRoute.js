const express = require("express");
const bloggerRouter = express.Router();
const { ROLES, authenticate, requireRole } = require("../Authentication/Auth");
const upload = require("../DB connection/multerConfig");
const { logoutBlogger } = require("../controller/userController");
const {
    getPostId ,
  BloggerPostEdit,
  BloggerProfile,
  profileImage,
  BloggerPost,
  getAllPosts,
  explorePosts,
  toggleLike,
  getStats,
  updateSettings,
  deleteAccount,
  contactUs
} = require("../controller/BloggerController");

const bloggerOnly = [authenticate, requireRole(ROLES.BLOGGER)];

// logout BLogger
bloggerRouter.post("/logoutBlogger", logoutBlogger);
// Get Blogger Profile
bloggerRouter.get("/BloggerProfile", bloggerOnly, BloggerProfile);

bloggerRouter.post("/BloggerPostEdit/:id", bloggerOnly, upload.single("image"), BloggerPostEdit);
bloggerRouter.get("/Blogger/getPostById/:id", bloggerOnly, getPostId )


// Blogger Post

bloggerRouter.post(
  "/Blogger/blogger-post/:id",
  bloggerOnly,
  upload.single("image"),
  BloggerPost
);
// Upload Profile Image
bloggerRouter.post(
  "/profileImage",
  bloggerOnly,
  upload.single("profile_image"),
  profileImage
);
bloggerRouter.get("/Blogger/getAllPost", bloggerOnly, getAllPosts);

bloggerRouter.get("/Blogger/explore", bloggerOnly, explorePosts);
bloggerRouter.post("/Blogger/like/:id", bloggerOnly, toggleLike);
bloggerRouter.get("/Blogger/stats", bloggerOnly, getStats);
bloggerRouter.post("/Blogger/settings", bloggerOnly, updateSettings);
bloggerRouter.post("/Blogger/deleteAccount", bloggerOnly, deleteAccount);
bloggerRouter.post("/Blogger/contact", bloggerOnly, contactUs);

module.exports = bloggerRouter;
