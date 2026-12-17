const { randomUUID } = require("crypto");
const mongoose = require("../DatabaseConn");

// Uploaded pictures, served at /images/<id>
const imageSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => randomUUID() },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
      index: true,
    },
    contentType: { type: String, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true, collection: "image" }
);

module.exports = mongoose.model("image", imageSchema);
