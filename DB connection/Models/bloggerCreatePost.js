const mongoose = require("../DatabaseConn");

const postSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
      index: true,
    },
    post_title: { type: String, required: true },
    post_content: { type: String, required: true },
    image: { type: String, default: null },
    visibility: {
      type: String,
      enum: ["public", "private"],
      required: true,
      default: "public",
    },
  },
  { timestamps: true, collection: "bloggercreatepost" }
);

module.exports = mongoose.model("bloggercreatepost", postSchema);
