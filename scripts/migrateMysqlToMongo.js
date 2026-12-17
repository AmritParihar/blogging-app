// Copies the old MySQL data into MongoDB. Run once: npm run migrate
// MySQL is only read. Stops if MongoDB already contains users, states or posts.
// OTPs are not copied because they expire after 15 minutes.
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const mysql = require("mysql2/promise");
const mongoose = require("../DB connection/DatabaseConn");

const model = (name) => require(`../DB connection/Models/${name}`);
const Role = model("Role");
const User = model("UserModel");
const UserDetails = model("userDetails");
const State = model("state");
const City = model("city");
const Post = model("bloggerCreatePost");
const Like = model("BloggerLike");

async function main() {
  await mongoose.connection.asPromise();
  for (const Model of [User, State, City, Post]) {
    if (await Model.countDocuments()) {
      throw new Error(`MongoDB collection "${Model.collection.name}" is not empty`);
    }
  }

  const sql = await mysql.createConnection({
    host: process.env.DATABASE_HOST,
    port: process.env.DATABASE_PORT,
    user: process.env.DATABASE_USERNAME,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
  });

  const read = async (table, optional = false) => {
    try {
      const [rows] = await sql.query(`SELECT * FROM \`${table}\` ORDER BY id`);
      return rows;
    } catch (error) {
      if (optional && error.code === "ER_NO_SUCH_TABLE") return [];
      throw error;
    }
  };
  const dates = (row) => ({
    createdAt: row.createdAt || row.created_at || new Date(),
    updatedAt: row.updatedAt || row.updated_at || new Date(),
  });

  try {
    // Read and convert everything first, so bad data stops the run before any write
    const ids = { user: new Map(), state: new Map(), post: new Map() };
    const newId = (map, oldId) => {
      const id = new mongoose.Types.ObjectId();
      map.set(oldId, id);
      return id;
    };
    const skipped = [];
    const linked = (table, rows, ...links) =>
      rows.filter((row) => {
        const ok = links.every(([map, column]) => map.has(row[column]));
        if (!ok) skipped.push(`${table} #${row.id}`);
        return ok;
      });

    const roles = (await read("role")).map((r) => ({ _id: r.id, roleName: r.roleName }));
    const states = (await read("states")).map((r) => ({
      _id: newId(ids.state, r.id), state: r.state, code: r.code, ...dates(r),
    }));
    const cities = linked("city", await read("city"), [ids.state, "stateId"]).map((r) => ({
      city: r.city, code: r.code, stateId: ids.state.get(r.stateId), ...dates(r),
    }));
    const users = (await read("user")).map((r) => ({
      _id: newId(ids.user, r.id), email: r.email, password: r.password,
      role_id: r.role_id, profile_image: r.profile_image,
      status: r.status || "Active", ...dates(r),
    }));
    const details = linked("userdetails", await read("userdetails"), [ids.user, "userId"]).map(
      ({ id, ...r }) => ({ ...r, userId: ids.user.get(r.userId) })
    );
    const posts = linked("bloggercreatepost", await read("bloggercreatepost"), [ids.user, "userId"]).map((r) => ({
      _id: newId(ids.post, r.id), userId: ids.user.get(r.userId),
      post_title: r.post_title, post_content: r.post_content, image: r.image,
      visibility: r.visibility || "private", ...dates(r),
    }));
    const likes = linked("like", await read("like", true), [ids.user, "userId"], [ids.post, "postId"]).map((r) => ({
      userId: ids.user.get(r.userId), postId: ids.post.get(r.postId), ...dates(r),
    }));

    const batches = [[State, states], [City, cities], [User, users], [UserDetails, details], [Post, posts], [Like, likes]];
    for (const [Model, rows] of batches) {
      for (const row of rows) {
        const error = new Model(row).validateSync();
        if (error) throw new Error(`${Model.collection.name}: ${error.message}`);
      }
    }

    for (const { _id, roleName } of roles) {
      await Role.updateOne({ _id }, { $set: { roleName } }, { upsert: true });
    }
    for (const [Model, rows] of batches) {
      await Model.init(); // build the unique indexes first
      await Model.insertMany(rows);
      console.log(`${Model.collection.name}: ${rows.length} copied`);
    }
    if (skipped.length) {
      console.log("Skipped (linked row no longer exists):", skipped.join(", "));
    }
  } finally {
    await sql.end();
  }
}

main()
  .then(() => console.log("Migration finished"))
  .catch((error) => {
    console.error("Migration failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
