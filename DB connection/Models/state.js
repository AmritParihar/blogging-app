const mongoose = require("../DatabaseConn");

const stateSchema = new mongoose.Schema(
  {
    state: { type: String, required: true, unique: true },
    code: { type: String, required: true, unique: true },
  },
  { timestamps: true, collection: "states" }
);

module.exports = mongoose.model("state", stateSchema);
