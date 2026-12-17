require("dotenv").config();
const mongoose = require("mongoose");

// Send "id" (string) in JSON responses, as the pages expect
mongoose.set("toJSON", { virtuals: true, versionKey: false });

async function connectToDatabase() {
  try {
    const uri = process.env.MONGO_URI;
    if (!uri || uri.includes("USERNAME:PASSWORD")) {
      throw new Error("Set MONGO_URI in .env to your MongoDB Atlas connection string");
    }
    await mongoose.connect(uri);
    console.log("<<==-- Database connection successful --==>>");
  } catch (error) {
    console.error("<<==-- Failed to connect to the database --==>>", error.message);
  }
}
connectToDatabase();

module.exports = mongoose;
