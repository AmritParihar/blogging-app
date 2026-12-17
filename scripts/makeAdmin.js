// Makes an existing account the admin. There can be only one:
//   npm run make-admin -- you@example.com
//   npm run make-admin -- you@example.com --replace   (current admin becomes a blogger)
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const mongoose = require("../DB connection/DatabaseConn");
const { ROLES } = require("../Authentication/Auth");
const User = require("../DB connection/Models/UserModel");

async function main() {
  const email = (process.argv[2] || "").trim().toLowerCase();
  if (!email) throw new Error("Usage: npm run make-admin -- you@example.com");
  await mongoose.connection.asPromise();
  await User.init(); // make sure the "only one admin" index exists

  const user = await User.findOne({ email });
  if (!user) throw new Error(`No account found for ${email}. Sign up first.`);
  if (user.role_id === ROLES.ADMIN) {
    console.log(`${email} is already the admin.`);
    return;
  }

  const current = await User.findOne({ role_id: ROLES.ADMIN });
  if (current) {
    if (!process.argv.includes("--replace")) {
      throw new Error(`${current.email} is already the admin. Add --replace to hand over the role.`);
    }
    current.role_id = ROLES.BLOGGER;
    await current.save();
    console.log(`${current.email} is now a blogger.`);
  }

  user.role_id = ROLES.ADMIN;
  await user.save();
  console.log(`${email} is now the admin. Log out and log in again.`);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
