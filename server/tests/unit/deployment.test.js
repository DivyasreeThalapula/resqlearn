import "../helpers/testEnv.js";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import createApp from "../../src/app.js";
import { isDatabaseReady } from "../../src/config/db.js";
import { startTestServer } from "../helpers/http.js";

describe("readiness check (GET /api/ready)", () => {
  it("answers 200 when the database is reachable", async () => {
    const server = await startTestServer(createApp({ checkReadiness: async () => true }));
    try {
      const res = await server.request("GET", "/api/ready");
      assert.equal(res.status, 200);
      assert.equal(res.body.status, "ready");
      assert.deepEqual(res.body.checks, { database: "up" });
    } finally {
      await server.close();
    }
  });

  it("answers 503 when it is not, while /api/health still answers 200", async () => {
    const server = await startTestServer(createApp({ checkReadiness: async () => false }));
    try {
      const ready = await server.request("GET", "/api/ready");
      assert.equal(ready.status, 503);
      assert.equal(ready.body.success, false);
      assert.deepEqual(ready.body.checks, { database: "down" });
      assert.equal((await server.request("GET", "/api/health")).status, 200);
    } finally {
      await server.close();
    }
  });

  it("is not rate limited", async () => {
    const server = await startTestServer(createApp({ rateLimits: { api: 1 }, checkReadiness: async () => true }));
    try {
      for (let i = 0; i < 3; i += 1) assert.equal((await server.request("GET", "/api/ready")).status, 200);
    } finally {
      await server.close();
    }
  });

  it("reports not ready when Mongoose is not connected", async () => {
    assert.equal(await isDatabaseReady(), false);
  });
});

describe("serving the built web app", () => {
  let dist;
  let server;

  before(async () => {
    dist = fs.mkdtempSync(path.join(os.tmpdir(), "resq-dist-"));
    fs.mkdirSync(path.join(dist, "assets"));
    fs.writeFileSync(path.join(dist, "index.html"), "<!doctype html><title>ResQLearn</title><div id=root></div>");
    fs.writeFileSync(path.join(dist, "assets", "index-abc123.js"), "console.log('app')");
    fs.writeFileSync(path.join(dist, "favicon.svg"), "<svg xmlns='http://www.w3.org/2000/svg'/>");
    server = await startTestServer(createApp({ clientDist: dist, checkReadiness: async () => true }));
  });

  after(async () => {
    await server?.close();
    fs.rmSync(dist, { recursive: true, force: true });
  });

  it("serves index.html at / without caching it", async () => {
    const res = await server.request("GET", "/");
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type"), /text\/html/);
    assert.match(res.text, /ResQLearn/);
    assert.equal(res.headers.get("cache-control"), "no-cache");
  });

  it("serves index.html for app pages so React Router can show them", async () => {
    for (const page of ["/login", "/modules/665f1c2b9a1d4e0012345678", "/admin/institutions"]) {
      const res = await server.request("GET", page);
      assert.equal(res.status, 200, page);
      assert.match(res.text, /<div id=root>/, page);
    }
  });

  it("lets browsers cache hashed assets for a year", async () => {
    const res = await server.request("GET", "/assets/index-abc123.js");
    assert.equal(res.status, 200);
    assert.match(res.headers.get("cache-control"), /max-age=31536000, immutable/);
    const icon = await server.request("GET", "/favicon.svg");
    assert.equal(icon.status, 200);
    assert.equal(icon.headers.get("cache-control"), "no-cache");
  });

  it("keeps JSON 404s for unknown API routes and missing files", async () => {
    for (const url of ["/api/nope", "/api", "/assets/missing.js", "/robots.txt"]) {
      const res = await server.request("GET", url);
      assert.equal(res.status, 404, url);
      assert.equal(res.body?.success, false, url);
    }
  });

  it("does not answer non-GET requests with the web app", async () => {
    const res = await server.request("POST", "/login", { body: {} });
    assert.equal(res.status, 404);
  });

  it("allows lesson media from HTTPS sites and YouTube/Vimeo players in the CSP", async () => {
    const csp = (await server.request("GET", "/")).headers.get("content-security-policy");
    assert.match(csp, /img-src 'self' data: https:/);
    assert.match(csp, /media-src 'self' https:/);
    assert.match(csp, /frame-src https:\/\/www\.youtube-nocookie\.com https:\/\/player\.vimeo\.com/);
    assert.match(csp, /script-src 'self'/);
    assert.match(csp, /object-src 'none'/);
  });

  it("is off unless a build folder is given (development and tests)", async () => {
    const plain = await startTestServer(createApp({ checkReadiness: async () => true }));
    try {
      assert.equal((await plain.request("GET", "/")).status, 404);
    } finally {
      await plain.close();
    }
  });
});
