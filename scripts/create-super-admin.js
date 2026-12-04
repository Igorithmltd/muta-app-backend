/**
 * Create (or promote) a super admin, and optionally migrate legacy admins.
 *
 *   node scripts/create-super-admin.js --email admin@muta.fit --password 'S3cure!Pass' --first Muta --last Admin
 *   node scripts/create-super-admin.js --migrate-legacy        # admins without adminRole -> super_admin
 *   node scripts/create-super-admin.js --migrate-legacy=admin  # admins without adminRole -> admin
 *
 * Uses MONGODB_URL from .env.
 */
require("dotenv").config();
const mongoose = require("mongoose");
const UserModel = require("../models/user.model");

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, ...v] = a.replace(/^--/, "").split("=");
    return [k, v.length ? v.join("=") : true];
  })
);
// support "--email value" style
process.argv.slice(2).forEach((a, i, arr) => {
  if (a.startsWith("--") && !a.includes("=") && arr[i + 1] && !arr[i + 1].startsWith("--")) {
    args[a.slice(2)] = arr[i + 1];
  }
});

(async () => {
  await mongoose.connect(process.env.MONGODB_URL);

  if (args["migrate-legacy"]) {
    const role = args["migrate-legacy"] === "admin" ? "admin" : "super_admin";
    const res = await UserModel.updateMany(
      { userType: "admin", adminRole: { $exists: false } },
      { $set: { adminRole: role, isAdminActive: true } }
    );
    console.log(`Migrated ${res.modifiedCount} legacy admin(s) to ${role}`);
  }

  if (args.email) {
    const email = String(args.email).toLowerCase().trim();
    let user = await UserModel.findOne({ email });
    if (user) {
      user.userType = "admin";
      user.adminRole = "super_admin";
      user.isAdminActive = true;
      if (args.password) user.password = args.password;
      await user.save();
      console.log(`Promoted ${email} to super_admin`);
    } else {
      if (!args.password || String(args.password).length < 8) {
        console.error("--password (min 8 chars) is required to create a new admin");
        process.exit(1);
      }
      await UserModel.create({
        email,
        password: args.password,
        firstName: args.first || "Super",
        lastName: args.last || "Admin",
        userType: "admin",
        adminRole: "super_admin",
        isAdminActive: true,
        isVerified: true,
        isRegistrationComplete: true,
        servicePlatform: "local",
        status: "active",
      });
      console.log(`Created super_admin ${email}`);
    }
  }

  await mongoose.disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
