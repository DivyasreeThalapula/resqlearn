/**
 * Resets a super admin's password. Super admins can't be reset through the
 * API, so this is the recovery path. Run it yourself, on a trusted machine,
 * against the database in server/.env:
 *
 *   npm run reset-super-admin-password --prefix server
 *
 * The new password is typed without being shown and is never printed or
 * logged. All of that account's existing sessions end.
 */
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { askHidden } from "./lib/askHidden.js";
import config from "../src/config/env.js";
import { connectDB, disconnectDB } from "../src/config/db.js";
import { emailField, newPasswordField } from "../src/modules/users/user.schemas.js";
import { resetSuperAdminPassword } from "../src/modules/auth/account.service.js";

const main = async () => {
  console.log(`Reset a ResQLearn super admin's password (${config.nodeEnv} database)\n`);
  const rl = readline.createInterface({ input: stdin, output: stdout });
  const emailInput = await rl.question("Super admin email: ");
  rl.close();
  const password = await askHidden("New password (hidden): ");
  const confirm = await askHidden("Confirm new password: ");

  if (password !== confirm) throw new Error("Passwords do not match.");

  const email = emailField.safeParse(emailInput);
  if (!email.success) throw new Error(email.error.issues[0].message);
  const newPassword = newPasswordField.safeParse(password);
  if (!newPassword.success) throw new Error(newPassword.error.issues.map((issue) => issue.message).join("\n"));

  await connectDB(config.mongoUri);
  const user = await resetSuperAdminPassword({ email: email.data, newPassword: newPassword.data });
  console.log(`\nPassword reset for ${user.email}. All of its existing sessions have ended.`);
};

main()
  .catch((error) => {
    console.error(`\nCould not reset the password: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => disconnectDB());
