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
import config from "../src/config/env.js";
import { connectDB, disconnectDB } from "../src/config/db.js";
import { ROLES } from "../src/modules/users/user.roles.js";
import { createAccountSchema } from "../src/modules/users/user.schemas.js";
import { createUserAccount } from "../src/modules/users/user.service.js";

/** Reads a line without echoing what is typed. */
const askHidden = (question) =>
  new Promise((resolve, reject) => {
    if (!stdin.isTTY) {
      reject(new Error("Run this script in an interactive terminal."));
      return;
    }
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (char) => {
      if (char === "\r" || char === "\n" || char === "\u0004") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.off("data", onData);
        stdout.write("\n");
        resolve(value);
      } else if (char === "\u0003") {
        stdout.write("\n");
        process.exit(130); // Ctrl+C
      } else if (char === "\u007f" || char === "\b") {
        value = [...value].slice(0, -1).join("");
      } else {
        value += char;
      }
    };
    stdin.on("data", onData);
  });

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
