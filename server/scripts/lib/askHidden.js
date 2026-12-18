import { stdin, stdout } from "node:process";

/** Reads a line without echoing what is typed. */
export const askHidden = (question) =>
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
