const bcrypt = require("bcrypt");
const { isValidObjectId } = require("mongoose");
const User = require("../DB connection/Models/UserModel");
const UserDetails = require("../DB connection/Models/userDetails");
const bloggerCreatePost = require("../DB connection/Models/bloggerCreatePost");
const Like = require("../DB connection/Models/BloggerLike");
const { saveImage, deleteImage } = require("./imageStore");
const deleteUserAndData = require("./deleteUserData");
const { transporter } = require("./mailler/mailler");

const VISIBILITIES = ["public", "private"];
const DEFAULT_PROFILE_IMAGE = "/Image/default.png";

const serverError = (res, action, error) => {
  console.error(`Error ${action}:`, error);
  res.status(500).json({ success: false, message: "Server error" });
};

const getPaging = (query, defaultLimit) => {
  const page = Math.max(parseInt(query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit) || defaultLimit, 1), 50);
  return { page, limit, skip: (page - 1) * limit };
};

const pagination = (totalPosts, page, limit) => {
  const totalPages = Math.max(Math.ceil(totalPosts / limit), 1);
  return {
    totalPosts,
    currentPage: page,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
};

// Blogger Profile
const BloggerProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .select("email profile_image role_id")
      .populate("details")
      .populate("role");

    if (!user || !user.details) {
      return res.status(404).json({ message: "User profile not found" });
    }

    const { details } = user;
    res.json({
      email: user.email,
      userName: details.userName,
      firstName: details.firstName,
      lastName: details.lastName,
      location: `${details.city}, ${details.state}, ${details.zipCode}`,
      contact: details.contact,
      role: user.role?.roleName,
      profileImage: user.profile_image || DEFAULT_PROFILE_IMAGE,
    });
  } catch (error) {
    serverError(res, "fetching profile", error);
  }
};

// Upload Profile Picture
const profileImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const oldImage = req.user.profile_image;
    const imageUrl = await saveImage(req.user.id, req.file);
    req.user.profile_image = imageUrl;
    await req.user.save();
    await deleteImage(oldImage);

    res.status(200).json({ message: "Profile image uploaded successfully", imageUrl });
  } catch (error) {
    serverError(res, "uploading profile image", error);
  }
};

// Create a post
const BloggerPost = async (req, res) => {
  try {
    const { post_title, post_content, visibility } = req.body;

    if (!post_title?.trim() || !post_content?.trim()) {
      return res.status(400).json({ message: "Title and content are required" });
    }
    if (visibility && !VISIBILITIES.includes(visibility)) {
      return res.status(400).json({ message: "Visibility must be public or private" });
    }
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const newPost = await bloggerCreatePost.create({
      userId: req.user.id,
      post_title,
      post_content,
      visibility: visibility || "public",
      image: await saveImage(req.user.id, req.file),
    });

    res.status(201).json({
      success: true,
      message: "Post created successfully!",
      data: newPost,
    });
  } catch (error) {
    serverError(res, "creating post", error);
  }
};

const getPostId = async (req, res) => {
  const postId = req.params.id;
  if (!isValidObjectId(postId)) {
    return res.status(400).json({ success: false, message: "Invalid Post ID" });
  }

  try {
    const post = await bloggerCreatePost.findById(postId);
    // Private posts are visible only to their author
    if (!post || (post.visibility !== "public" && post.userId.toString() !== req.user.id)) {
      return res.status(404).json({ success: false, message: "Post not found" });
    }
    res.json({ success: true, post });
  } catch (error) {
    serverError(res, "fetching post", error);
  }
};

const BloggerPostEdit = async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    return res.status(400).json({ message: "Invalid post ID" });
  }

  const { post_title, post_content, visibility } = req.body;
  if (visibility && !VISIBILITIES.includes(visibility)) {
    return res.status(400).json({ message: "Visibility must be public or private" });
  }
  // A field may be left out, but not blanked
  if ([post_title, post_content].some((text) => text !== undefined && !String(text).trim())) {
    return res.status(400).json({ message: "Title and content are required" });
  }

  try {
    const post = await bloggerCreatePost.findOne({ _id: id, userId: req.user.id });
    if (!post) {
      return res.status(404).json({ message: "Post not found or unauthorized" });
    }

    const oldImage = post.image;
    if (req.file) post.image = await saveImage(req.user.id, req.file);
    if (post_title) post.post_title = post_title;
    if (post_content) post.post_content = post_content;
    if (visibility) post.visibility = visibility;
    await post.save();
    if (req.file) await deleteImage(oldImage);

    res.status(200).json({ success: true, message: "Post updated successfully!" });
  } catch (error) {
    serverError(res, "updating post", error);
  }
};

// The logged-in blogger's own posts
const getAllPosts = async (req, res) => {
  try {
    const { page, limit, skip } = getPaging(req.query, 3);
    const filter = { userId: req.user.id };
    const [posts, totalPosts] = await Promise.all([
      bloggerCreatePost
        .find(filter)
        .select("post_title post_content image createdAt")
        .sort({ _id: -1 })
        .skip(skip)
        .limit(limit),
      bloggerCreatePost.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: posts,
      pagination: pagination(totalPosts, page, limit),
    });
  } catch (error) {
    serverError(res, "fetching posts", error);
  }
};

// Everyone's public posts, with author names and likes
const explorePosts = async (req, res) => {
  try {
    const { page, limit, skip } = getPaging(req.query, 6);
    const filter = { visibility: "public" };
    const [posts, totalPosts] = await Promise.all([
      bloggerCreatePost.find(filter).sort({ _id: -1 }).skip(skip).limit(limit),
      bloggerCreatePost.countDocuments(filter),
    ]);

    const [authors, likes] = await Promise.all([
      UserDetails.find({ userId: { $in: posts.map((p) => p.userId) } }).select("userId userName"),
      Like.find({ postId: { $in: posts.map((p) => p._id) } }).select("userId postId"),
    ]);
    const names = new Map(authors.map((a) => [a.userId.toString(), a.userName]));

    res.json({
      success: true,
      data: posts.map((post) => {
        const postLikes = likes.filter((like) => like.postId.equals(post._id));
        return {
          id: post.id,
          post_title: post.post_title,
          post_content: post.post_content,
          image: post.image,
          createdAt: post.createdAt,
          author: names.get(post.userId.toString()) || "Unknown",
          likes: postLikes.length,
          likedByMe: postLikes.some((like) => like.userId.toString() === req.user.id),
        };
      }),
      pagination: pagination(totalPosts, page, limit),
    });
  } catch (error) {
    serverError(res, "fetching public posts", error);
  }
};

// Like a post, or remove the like if it is already there
const toggleLike = async (req, res) => {
  const postId = req.params.id;
  if (!isValidObjectId(postId)) {
    return res.status(400).json({ message: "Invalid post ID" });
  }

  try {
    if (!(await bloggerCreatePost.exists({ _id: postId, visibility: "public" }))) {
      return res.status(404).json({ message: "Post not found" });
    }

    const like = { userId: req.user.id, postId };
    const { deletedCount } = await Like.deleteMany(like);
    if (!deletedCount) await Like.updateOne(like, {}, { upsert: true });

    res.json({
      success: true,
      likedByMe: !deletedCount,
      likes: await Like.countDocuments({ postId }),
    });
  } catch (error) {
    serverError(res, "updating like", error);
  }
};

// Numbers for the blogger home page
const getStats = async (req, res) => {
  try {
    const postIds = await bloggerCreatePost.distinct("_id", { userId: req.user.id });
    const [publicPosts, likesReceived] = await Promise.all([
      bloggerCreatePost.countDocuments({ userId: req.user.id, visibility: "public" }),
      Like.countDocuments({ postId: { $in: postIds } }),
    ]);
    res.json({ totalPosts: postIds.length, publicPosts, likesReceived });
  } catch (error) {
    serverError(res, "fetching stats", error);
  }
};

// Change name, email or password. Email and password also need the current password.
const updateSettings = async (req, res) => {
  const { name, newPassword, currentPassword } = req.body;
  const email =
    typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const user = req.user;

  try {
    if (newPassword && (typeof newPassword !== "string" || newPassword.length < 8)) {
      return res.status(400).json({ message: "New password must be at least 8 characters" });
    }
    const emailChanged = email && email !== user.email;
    if (emailChanged && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "Please enter a valid email" });
    }

    if (emailChanged || newPassword) {
      if (!(await bcrypt.compare(String(currentPassword || ""), user.password || ""))) {
        return res.status(400).json({ message: "Current password is incorrect" });
      }
      if (emailChanged && (await User.exists({ email, _id: { $ne: user._id } }))) {
        return res.status(409).json({ message: "Email already in use" });
      }
      if (emailChanged) user.email = email;
      if (newPassword) user.password = await bcrypt.hash(newPassword, 10);
      await user.save();
    }

    if (typeof name === "string" && name.trim()) {
      const details = await UserDetails.findOne({ userId: user.id });
      if (details) {
        const [firstName, ...rest] = name.trim().split(/\s+/);
        details.firstName = firstName;
        details.lastName = rest.join(" ");
        await details.save();
      }
    }

    res.json({ success: true, message: "Settings saved" });
  } catch (error) {
    serverError(res, "saving settings", error);
  }
};

const deleteAccount = async (req, res) => {
  try {
    const password = String(req.body.password || "");
    if (!(await bcrypt.compare(password, req.user.password || ""))) {
      return res.status(400).json({ message: "Password is incorrect" });
    }
    await deleteUserAndData(req.user);
    res.clearCookie("authToken");
    res.json({ success: true, message: "Account deleted" });
  } catch (error) {
    serverError(res, "deleting account", error);
  }
};

// Contact form: emails the site owner. At most 5 messages per user per hour.
const contactLog = new Map();

const contactUs = async (req, res) => {
  const { name, email, message } = req.body;
  if (![name, email, message].every((v) => typeof v === "string" && v.trim())) {
    return res.status(400).json({ message: "Name, email and message are required" });
  }

  const hourAgo = Date.now() - 60 * 60 * 1000;
  const recent = (contactLog.get(req.user.id) || []).filter((time) => time > hourAgo);
  if (recent.length >= 5) {
    return res.status(429).json({ message: "Too many messages. Please try again later." });
  }
  contactLog.set(req.user.id, [...recent, Date.now()]);

  try {
    await transporter.sendMail({
      from: process.env.G_FROM,
      to: process.env.G_FROM,
      replyTo: req.user.email,
      subject: "Contact form - Blogging Platform",
      text: `From: ${name} <${email}>\nAccount: ${req.user.email}\n\n${message.slice(0, 5000)}`,
    });
    res.json({ success: true, message: "Message sent" });
  } catch (error) {
    serverError(res, "sending contact message", error);
  }
};

module.exports = {
  BloggerProfile,
  getPostId,
  profileImage,
  BloggerPost,
  getAllPosts,
  BloggerPostEdit,
  explorePosts,
  toggleLike,
  getStats,
  updateSettings,
  deleteAccount,
  contactUs,
};
