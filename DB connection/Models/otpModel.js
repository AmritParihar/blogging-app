const mongoose = require("../DatabaseConn");

const otpSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
      index: true,
    },
    otp: { type: String, required: true, minlength: 6, maxlength: 6 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, collection: "otp" }
);

// MongoDB removes old OTPs by itself, one hour after they expire
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 });

module.exports = mongoose.model("otp", otpSchema);
