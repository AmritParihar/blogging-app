const mongoose = require("../DatabaseConn");

const likeSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
      index: true,
    },
    postId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "bloggercreatepost",
      required: true,
      index: true,
    },
  },
  { timestamps: true, collection: "like" }
);

module.exports = mongoose.model("like", likeSchema);
