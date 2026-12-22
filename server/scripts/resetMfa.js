/**
 * Turns off two-step sign-in for one account, for someone who has lost both
 * their authenticator app and their recovery codes. There is deliberately no
 * API for this: run it yourself, on a trusted machine, against the database
 * in MONGODB_URI, after confirming the person's identity another way.
 *
 *   npm run reset-mfa --prefix server
 *
 * It also ends every session of the account. A super admin then has to set
 * two-step sign-in up again before doing anything else.
 */
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";
import config from "../src/config/env.js";
import { connectDB, disconnectDB } from "../src/config/db.js";
import { recordAuditLog } from "../src/modules/audit/auditLog.service.js";
import { resetMfaByEmail } from "../src/modules/auth/mfa.service.js";

const main = async () => {
  console.log(`Turn off two-step sign-in for one account (${config.nodeEnv} database)\n`);
  const rl = readline.createInterface({ input: stdin, output: stdout });
  const email = (await rl.question("Email of the account: ")).trim().toLowerCase();
  const confirm = (await rl.question(`Type RESET to turn off two-step sign-in for ${email}: `)).trim();
  rl.close();
  if (confirm !== "RESET") throw new Error("Cancelled.");

  await connectDB(config.mongoUri, { autoIndex: false });
  const user = await resetMfaByEmail(email);
  await recordAuditLog({ actor: user, action: "MFA_DISABLED", resourceType: "user", resourceId: user._id, metadata: { by: "operator_script" } });
  console.log(`\nTwo-step sign-in is off for ${user.email}. Their sessions have ended.`);
};

main()
  .catch((error) => {
    console.error(`\nCould not reset two-step sign-in: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => disconnectDB());
