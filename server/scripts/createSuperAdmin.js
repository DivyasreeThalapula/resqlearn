/**
 * Creates a super admin account. There is deliberately no API for this:
 * run it yourself, on a trusted machine, against the database in server/.env.
 *
 *   npm run create-super-admin --prefix server
 *
 * The password is typed without being shown and is never printed or logged.
 */
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { askHidden } from "./lib/askHidden.js";
import config from "../src/config/env.js";
import { connectDB, disconnectDB } from "../src/config/db.js";
import { ROLES } from "../src/modules/users/user.roles.js";
import { createAccountSchema } from "../src/modules/users/user.schemas.js";
import { createUserAccount } from "../src/modules/users/user.service.js";

const main = async () => {
  console.log(`Create a ResQLearn super admin (${config.nodeEnv} database)\n`);
  const rl = readline.createInterface({ input: stdin, output: stdout });
  const name = await rl.question("Full name: ");
  const email = await rl.question("Email: ");
  rl.close();
  const password = await askHidden("Password (hidden): ");
  const confirm = await askHidden("Confirm password: ");

  if (password !== confirm) throw new Error("Passwords do not match.");

  const parsed = createAccountSchema.safeParse({ name, email, password });
  if (!parsed.success) {
    throw new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("\n"));
  }

  await connectDB(config.mongoUri);
  const user = await createUserAccount({ ...parsed.data, role: ROLES.SUPER_ADMIN });
  console.log(`\nSuper admin created: ${user.email}`);
};

main()
  .catch((error) => {
    console.error(`\nCould not create super admin: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => disconnectDB());
