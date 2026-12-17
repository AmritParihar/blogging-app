const mongoose = require("../DatabaseConn");

const citySchema = new mongoose.Schema(
  {
    city: { type: String, required: true },
    stateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "state",
      required: true,
      index: true,
    },
    code: { type: String, required: true, unique: true },
  },
  { timestamps: true, collection: "city" }
);

module.exports = mongoose.model("city", citySchema);
