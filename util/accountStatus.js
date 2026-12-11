/**
 * What a user's account status means (Admin › Users):
 *
 *  - active     Normal account. Set automatically when the user signs in.
 *  - inactive   Two cases:
 *                 • never signed in yet (the old default for every new account) —
 *                   signing in makes it active;
 *                 • deactivated by an admin (statusChangedBy is set) — the user
 *                   cannot sign in or use the app until an admin sets it active.
 *  - suspended  Blocked by an admin (e.g. abuse): cannot sign in, and any open
 *               session stops working on the next request.
 *
 * Before this, the status was only a label: nothing checked it, and since
 * nothing ever set "active", every user showed as inactive.
 */
const UserModel = require("../models/user.model");

const MESSAGES = {
  suspended:
    "Your account has been suspended. Please contact MutaFit support if you think this is a mistake.",
  inactive:
    "Your account has been deactivated. Please contact MutaFit support to reactivate it.",
};

/** Returns { code, error } if this account may not be used, otherwise null. */
function accountBlock(user) {
  if (!user || user.userType === "admin") return null;
  if (user.status === "suspended") {
    return { code: "ACCOUNT_SUSPENDED", error: MESSAGES.suspended };
  }
  if (user.status === "inactive" && user.statusChangedBy) {
    return { code: "ACCOUNT_DEACTIVATED", error: MESSAGES.inactive };
  }
  return null;
}

/** Marks a never-used ("inactive" by default) account active on sign-in. */
async function markSignedIn(user) {
  if (!user || user.userType === "admin") return;
  const set = { lastLoginAt: new Date() };
  if (user.status !== "active" && !accountBlock(user)) set.status = "active";
  await UserModel.updateOne({ _id: user._id }, { $set: set }).catch(() => {});
  if (set.status) user.status = "active";
}

// Short cache so the auth middleware doesn't hit the DB on every request.
const cache = new Map();
const TTL_MS = 30 * 1000;

async function blockForUserId(userId) {
  const hit = cache.get(String(userId));
  if (hit && hit.at > Date.now() - TTL_MS) return hit.block;
  let user = null;
  try {
    user = await UserModel.findById(userId).select("status statusChangedBy userType").lean();
  } catch {
    return null; // never lock people out because of a lookup error
  }
  const block = accountBlock(user);
  cache.set(String(userId), { at: Date.now(), block });
  if (cache.size > 50000) cache.clear();
  return block;
}

function forgetUser(userId) {
  cache.delete(String(userId));
}

module.exports = { accountBlock, markSignedIn, blockForUserId, forgetUser, MESSAGES };
