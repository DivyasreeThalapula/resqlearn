/**
 * Applies the retention period for deactivated accounts
 * (DEACTIVATED_ACCOUNT_RETENTION_DAYS, see PRIVACY.md):
 *
 *   npm run privacy:retention --prefix server                    # dry run: only lists what would change
 *   npm run privacy:retention --prefix server -- --apply         # anonymises accounts past the period
 *   npm run privacy:retention --prefix server -- --start-undated # starts the clock today for accounts
 *                                                                # deactivated before dates were kept
 *
 * Anonymising is irreversible, so nothing changes without --apply. Super admin
 * accounts are never touched. Only account IDs are printed, never names or emails.
 */
import config from "../src/config/env.js";
import { connectDB, disconnectDB } from "../src/config/db.js";
import User from "../src/modules/users/user.model.js";
import { anonymiseUser, findRetentionCandidates } from "../src/modules/privacy/privacy.service.js";

const args = new Set(process.argv.slice(2));
const apply = args.has("--apply");
const startUndated = args.has("--start-undated");

const main = async () => {
  const unknown = [...args].filter((arg) => !["--apply", "--start-undated"].includes(arg));
  if (unknown.length) throw new Error(`Unknown option(s): ${unknown.join(", ")}`);

  await connectDB(config.mongoUri, { autoIndex: false });
  const now = new Date();
  const { cutoff, due, undated } = await findRetentionCandidates({ retentionDays: config.privacy.retentionDays, now });

  console.log(`Retention period: ${config.privacy.retentionDays} days (deactivated on or before ${cutoff.toISOString()})`);
  console.log(`Past the retention period: ${due.length}`);
  for (const user of due) console.log(`  ${user._id} (${user.role}, deactivated ${user.deactivatedAt.toISOString()})`);
  console.log(`Deactivated with no date recorded: ${undated.length}`);

  if (startUndated && undated.length) {
    const result = await User.updateMany(
      { _id: { $in: undated.map((u) => u._id) }, deactivatedAt: null },
      { $set: { deactivatedAt: now } }
    );
    console.log(`  Retention clock started today for ${result.modifiedCount} account(s).`);
  } else if (undated.length) {
    console.log("  Run with --start-undated to start their retention period today.");
  }

  if (!apply) {
    console.log(due.length ? "\nDry run: nothing was anonymised. Run with --apply to anonymise these accounts." : "\nNothing to do.");
    return;
  }

  let done = 0;
  for (const user of due) {
    await anonymiseUser(user, now);
    done += 1;
  }
  console.log(`\nAnonymised ${done} account(s).`);
};

main()
  .catch((error) => {
    console.error(`Retention run failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => disconnectDB());
