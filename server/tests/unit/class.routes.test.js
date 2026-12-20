import "../helpers/testEnv.js";
import { after, afterEach, before, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import createApp from "../../src/app.js";
import { signAccessToken } from "../../src/modules/auth/auth.tokens.js";
import Class from "../../src/modules/classes/class.model.js";
import Institution from "../../src/modules/institutions/institution.model.js";
import User from "../../src/modules/users/user.model.js";
import { ROLES } from "../../src/modules/users/user.roles.js";
import { authCookieHeader, startTestServer } from "../helpers/http.js";

// Regression: the institutions router (mounted at /api/institutions) has an
// admins-only `/:id` prefix that also matched /:id/classes, so teachers got 403
// before the class router ran. The full app is used here, so the order in which
// app.js mounts the routers is what is tested. Only database calls are stubbed.
const schoolId = "665f1c2b9a1d4e0012345601";
const people = {
  teacher: { _id: "665f1c2b9a1d4e0012345611", role: ROLES.TEACHER },
  student: { _id: "665f1c2b9a1d4e0012345612", role: ROLES.STUDENT },
  admin: { _id: "665f1c2b9a1d4e0012345613", role: ROLES.INSTITUTION_ADMIN },
};
const cookieFor = (who) => authCookieHeader(signAccessToken(people[who]._id, 0));

let api;
let classFilters;

before(async () => {
  api = await startTestServer(createApp({ rateLimits: { api: 1_000 } }));
});
after(() => api?.close());

beforeEach(() => {
  classFilters = [];
  mock.method(User, "findById", async (id) => {
    const person = Object.values(people).find((p) => p._id === String(id));
    return person && { ...person, institution: schoolId, isActive: true, tokenVersion: 0, mustChangePassword: false };
  });
  mock.method(Institution, "findById", async () => ({ _id: schoolId, isActive: true }));
  mock.method(Class, "find", (filter) => {
    classFilters.push(filter);
    const chain = { populate: () => chain, sort: async () => [{ _id: "c1", name: "Grade 8A" }] };
    return chain;
  });
});
afterEach(() => mock.restoreAll());

describe("class routes under /api/institutions/:id/classes", () => {
  it("a teacher can list classes of their own institution (200), limited to classes they teach", async () => {
    const res = await api.request("GET", `/api/institutions/${schoolId}/classes`, { cookie: cookieFor("teacher") });
    assert.equal(res.status, 200, res.text);
    assert.deepEqual(res.body.data.map((c) => c.name), ["Grade 8A"]);
    assert.equal(String(classFilters[0].teachers), people.teacher._id, "the list is filtered to the teacher's own classes");
  });

  it("students are still refused (403), and admins still reach the class routes", async () => {
    assert.equal((await api.request("GET", `/api/institutions/${schoolId}/classes`, { cookie: cookieFor("student") })).status, 403);
    assert.equal((await api.request("GET", `/api/institutions/${schoolId}/classes`, { cookie: cookieFor("admin") })).status, 200);
  });

  it("the other institution routes stay admins-only for teachers", async () => {
    for (const path of ["", "/stats", "/students"]) {
      const res = await api.request("GET", `/api/institutions/${schoolId}${path}`, { cookie: cookieFor("teacher") });
      assert.equal(res.status, 403, path || "/");
    }
  });
});
