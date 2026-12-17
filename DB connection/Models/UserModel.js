const mongoose = require("../DatabaseConn");
require("./Role");

const userSchema = new mongoose.Schema(
  {
    // Stored in lower case: MongoDB compares text case-sensitively
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, default: null },
    role_id: { type: Number, ref: "role", default: 2 }, // Default to Blogger
    profile_image: { type: String, default: null },
    status: { type: String, required: true, default: "Active" },
  },
  { timestamps: true, collection: "user" }
);

// Only one admin: MongoDB rejects a second user with role_id 1
userSchema.index(
  { role_id: 1 },
  { name: "only_one_admin", unique: true, partialFilterExpression: { role_id: 1 } }
);

// user.role and user.details, loaded with populate()
userSchema.virtual("role", {
  ref: "role",
  localField: "role_id",
  foreignField: "_id",
  justOne: true,
});
userSchema.virtual("details", {
  ref: "userdetails",
  localField: "_id",
  foreignField: "userId",
  justOne: true,
});

module.exports = mongoose.model("user", userSchema);
