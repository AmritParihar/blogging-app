const { isValidObjectId } = require("mongoose");
const { ROLES } = require("../Authentication/Auth");
const User = require("../DB connection/Models/UserModel");
const UserDetails = require("../DB connection/Models/userDetails");
const bloggerCreatePost = require("../DB connection/Models/bloggerCreatePost");
const Like = require("../DB connection/Models/BloggerLike");
const { deleteImage } = require("./imageStore");
const deleteUserAndData = require("./deleteUserData");

const manageBlogger = async (req, res) => {
  try {
    const allUsers = await User.find({ role_id: ROLES.BLOGGER })
      .select("email status")
      .populate("details", "userId firstName lastName")
      .sort({ _id: 1 });
    const users = allUsers.filter((user) => user.details); // only users with details

    const Blogger = users.map((user) => ({
      id: user.id,
      email: user.email,
      status: user.status,
      name: `${user.details.firstName} ${user.details.lastName}`
    }));

    res.status(200).json(Blogger);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};

const deleteBlogger = async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    return res.status(404).json({ message: "Blogger not found" });
  }
  try {
    const findBlogger = await User.findOne({ _id: id, role_id: ROLES.BLOGGER });
    // Check if user exists
    if (!findBlogger) {
      return res.status(404).json({ message: "Blogger not found" });
    }

    await deleteUserAndData(findBlogger);

    res.status(200).json({ message: "blogger deleted" });
  } catch (error) {
    console.error("error to delteing a blogger=-=-==-=->>>>>", error);
    res.status(500).json({ error: "Server error" });
  }
};



const editBlogger = async (req, res) => {
  const { id } = req.params;
  const { name, status } = req.body;
  const email =
    typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";

  if (!isValidObjectId(id)) {
    return res.status(404).json({ message: "User not found" });
  }

  if (status && !["Active", "Inactive"].includes(status)) {
    return res.status(400).json({ message: "Status must be Active or Inactive" });
  }

  try {
    const findBlogger = await User.findOne({
      _id: id,
      role_id: ROLES.BLOGGER // admin accounts cannot be changed here
    }).populate("details");

    if (!findBlogger) {
      return res.status(404).json({ message: "User not found" });
    }
    if (name && findBlogger.details) {
      const nameParts = name.trim().split(" ");
      findBlogger.details.firstName = nameParts[0];
      findBlogger.details.lastName = nameParts.slice(1).join(" ");
    }
    if (email) {
      const emailExists = await User.findOne({ email, _id: { $ne: id } });
      if (emailExists) {
        return res.status(409).json({ message: "Email already in use" });
      }
      findBlogger.email = email;
    }
    if (status) {
      findBlogger.status = status;
    }
    if (findBlogger.details) await findBlogger.details.save();
    await findBlogger.save();
    res.status(200).json({ message: "Blogger updated successfully" });
  } catch (error) {
    console.log("Error updating Blogger =-=-=-=->>>>", error);
    res.status(500).json({ error: "Server error" });
  }
};


// Author names for a list of posts, as a Map of user id -> name
const authorNames = async (posts) => {
  const details = await UserDetails.find({
    userId: { $in: posts.map((post) => post.userId) }
  }).select("userId userName");
  return new Map(details.map((d) => [d.userId.toString(), d.userName]));
};

// Numbers and latest activity for the admin dashboard
const dashboard = async (req, res) => {
  try {
    const bloggers = { role_id: ROLES.BLOGGER };
    const [totalUsers, inactiveUsers, totalPosts, newUsers, newPosts] = await Promise.all([
      User.countDocuments(bloggers),
      User.countDocuments({ ...bloggers, status: "Inactive" }),
      bloggerCreatePost.countDocuments(),
      User.find(bloggers).sort({ createdAt: -1 }).limit(5).populate("details"),
      bloggerCreatePost.find().sort({ createdAt: -1 }).limit(5)
    ]);
    const names = await authorNames(newPosts);

    const activity = [
      ...newUsers.map((user) => ({
        text: `New blogger registered: ${user.details?.userName || user.email}`,
        date: user.createdAt
      })),
      ...newPosts.map((post) => ({
        text: `"${post.post_title}" posted by ${names.get(post.userId.toString()) || "Unknown"}`,
        date: post.createdAt
      }))
    ]
      .sort((a, b) => b.date - a.date)
      .slice(0, 5);

    res.json({ totalUsers, inactiveUsers, totalPosts, activity });
  } catch (error) {
    console.error("Error loading dashboard:", error);
    res.status(500).json({ error: "Server error" });
  }
};

const managePosts = async (req, res) => {
  try {
    const posts = await bloggerCreatePost
      .find()
      .select("post_title userId visibility createdAt")
      .sort({ _id: -1 });
    const names = await authorNames(posts);
    res.json(
      posts.map((post) => ({
        id: post.id,
        title: post.post_title,
        author: names.get(post.userId.toString()) || "Unknown",
        visibility: post.visibility,
        createdAt: post.createdAt
      }))
    );
  } catch (error) {
    console.error("Error loading posts:", error);
    res.status(500).json({ error: "Server error" });
  }
};

const deletePost = async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    return res.status(404).json({ message: "Post not found" });
  }
  try {
    const post = await bloggerCreatePost.findByIdAndDelete(id);
    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }
    await Like.deleteMany({ postId: post._id });
    await deleteImage(post.image);
    res.json({ message: "Post deleted" });
  } catch (error) {
    console.error("Error deleting post:", error);
    res.status(500).json({ error: "Server error" });
  }
};

module.exports = {
  dashboard,
  managePosts,
  deletePost,
  manageBlogger,
  deleteBlogger,
  editBlogger,
 
};
