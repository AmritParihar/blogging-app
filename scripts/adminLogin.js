// Creates the admin account, or gives the existing admin a new login:
//   npm run admin-login -- admin@example.com
// A new random password is printed once. Only its hash is stored.
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const { randomBytes } = require("crypto");
const bcrypt = require("bcrypt");
const mongoose = require("../DB connection/DatabaseConn");
const { ROLES } = require("../Authentication/Auth");
const User = require("../DB connection/Models/UserModel");
const UserDetails = require("../DB connection/Models/userDetails");

async function main() {
  const email = (process.argv[2] || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Usage: npm run admin-login -- admin@example.com");
  }
  await mongoose.connection.asPromise();
  await User.init(); // make sure the "only one admin" index exists

  const admin =
    (await User.findOne({ role_id: ROLES.ADMIN })) || new User({ role_id: ROLES.ADMIN });
  if (await User.exists({ email, _id: { $ne: admin._id } })) {
    throw new Error(`${email} is a blogger account. Use: npm run make-admin -- ${email}`);
  }

  const password = randomBytes(12).toString("base64url");
  admin.email = email;
  admin.password = await bcrypt.hash(password, 10);
  admin.status = "Active";
  await admin.save();

  if (!(await UserDetails.exists({ userId: admin._id }))) {
    await UserDetails.create({
      userId: admin._id,
      firstName: "Site",
      lastName: "Admin",
      city: "-",
      state: "-",
      zipCode: "-",
      contact: "-",
    });
  }
  console.log(`Admin email:    ${email}\nAdmin password: ${password}`);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
