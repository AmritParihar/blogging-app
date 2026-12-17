const UserDetails = require("../DB connection/Models/userDetails");
const OTP = require("../DB connection/Models/otpModel");
const Post = require("../DB connection/Models/bloggerCreatePost");
const Like = require("../DB connection/Models/BloggerLike");
const Image = require("../DB connection/Models/image");

// MongoDB has no cascading delete, so remove everything the user owns, then the user
const deleteUserAndData = async (user) => {
  const userId = user._id;
  const postIds = await Post.distinct("_id", { userId });
  await Like.deleteMany({ $or: [{ userId }, { postId: { $in: postIds } }] });
  await Post.deleteMany({ userId });
  await Image.deleteMany({ userId });
  await OTP.deleteMany({ userId });
  await UserDetails.deleteMany({ userId });
  await user.deleteOne();
};

module.exports = deleteUserAndData;
