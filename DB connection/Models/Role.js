const mongoose = require("../DatabaseConn");

// Fixed numeric ids: 1 = Admin, 2 = Blogger
const roleSchema = new mongoose.Schema(
  {
    _id: { type: Number, required: true },
    roleName: { type: String, required: true, unique: true },
  },
  { timestamps: true, collection: "role" }
);

const Role = mongoose.model("role", roleSchema);

// Create the two roles on an empty database
mongoose.connection.once("open", async () => {
  try {
    for (const [_id, roleName] of [[1, "Admin"], [2, "Blogger"]]) {
      await Role.updateOne({ _id }, { $setOnInsert: { roleName } }, { upsert: true });
    }
  } catch (error) {
    console.error("Error creating default roles:", error.message);
  }
});

module.exports = Role;
