const mongoose = require("../DatabaseConn");

const userDetailsSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
      unique: true,
    },
    firstName: { type: String, required: true },
    lastName: { type: String, default: "" },
    userName: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    stateCode: { type: String }, // matches code in the states collection
    cityCode: { type: String }, // matches code in the city collection
    zipCode: { type: String, required: true },
    contact: { type: String, required: true },
  },
  { collection: "userdetails" }
);

// Keep userName in step with the first and last name
userDetailsSchema.pre("validate", function () {
  if (this.firstName) {
    this.userName = `${this.firstName} ${this.lastName || ""}`.trim();
  }
});

module.exports = mongoose.model("userdetails", userDetailsSchema);
