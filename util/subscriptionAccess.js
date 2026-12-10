/**
 * The one definition of "this user has Premium right now".
 *
 * A subscription gives access while it is `active` AND its paid/gifted period
 * has not ended. Before, some endpoints only checked `status: "active"`
 * (e.g. /users/get-subscription-stats), and records with no end date counted
 * as active forever, so an expired user could still see Premium.
 * Paid plans whose renewal is late stay `active` in the database for a 3-day
 * grace period (cron) but no longer give access here.
 */
function activeAccessFilter(now = new Date()) {
  return {
    status: "active",
    $or: [
      { currentPeriodEnd: { $gt: now } },
      { currentPeriodEnd: { $exists: false }, nextPaymentDate: { $gt: now } },
      { currentPeriodEnd: null, nextPaymentDate: { $gt: now } },
    ],
  };
}

module.exports = { activeAccessFilter };
