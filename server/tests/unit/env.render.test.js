import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const envModule = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../src/config/env.js");

// env.js reads process.env once at import, so each case runs in a fresh process.
const clientUrlWith = (extra) =>
  execFileSync(
    process.execPath,
    ["--input-type=module", "-e", `const { default: c } = await import(${JSON.stringify(envModule)}); process.stdout.write(c.clientUrl);`],
    {
      env: {
        PATH: process.env.PATH,
        NODE_ENV: "test",
        MONGODB_URI: "mongodb://127.0.0.1:27017/placeholder",
        JWT_SECRET: "x".repeat(32),
        ...extra,
      },
      encoding: "utf8",
    }
  );

describe("CLIENT_URL on Render", () => {
  it("defaults to the service's public URL when CLIENT_URL is not set", () => {
    assert.equal(clientUrlWith({ RENDER_EXTERNAL_URL: "https://resqlearn.onrender.com" }), "https://resqlearn.onrender.com");
  });

  it("uses CLIENT_URL when it is set (e.g. a custom domain)", () => {
    assert.equal(
      clientUrlWith({ RENDER_EXTERNAL_URL: "https://resqlearn.onrender.com", CLIENT_URL: "https://learn.example.org" }),
      "https://learn.example.org"
    );
  });

  it("keeps the local default elsewhere", () => {
    assert.equal(clientUrlWith({}), "http://localhost:5173");
  });
});
