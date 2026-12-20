import "../helpers/testEnv.js";
import { afterEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { validateBody } from "../../src/middleware/validate.js";
import * as classes from "../../src/modules/classes/class.controller.js";
import Class from "../../src/modules/classes/class.model.js";
import JoinCode from "../../src/modules/classes/joinCode.model.js";
import { createClassSchema, joinWithCodeSchema } from "../../src/modules/classes/class.schemas.js";

const institutionId = "665f1c2b9a1d4e0012345678";

/** Runs validateBody(schema) and then the handler, like the router does. */
const run = async (schema, handler, req) => {
  const res = { status: mock.fn(function status() { return this; }), json: mock.fn() };
  await new Promise((resolve, reject) => validateBody(schema)(req, res, (err) => (err ? reject(err) : resolve())));
  await handler(req, res);
  return res;
};

afterEach(() => mock.restoreAll());

// Regression: validateBody puts the cleaned body in req.body (not req.validated.body).
// The class controller read req.validated.body, so every handler got `undefined`.
describe("class controller receives the validated request body", () => {
  it("createClass passes the cleaned body to the service", async () => {
    const create = mock.method(Class, "create", async (doc) => ({ _id: "c1", ...doc }));
    const req = {
      institution: { _id: institutionId },
      body: { name: "  Grade 8A  ", gradeOrYear: " 8 ", academicYear: "2026-2027" },
    };
    const res = await run(createClassSchema, classes.createClass, req);

    assert.equal(create.mock.callCount(), 1);
    const saved = create.mock.calls[0].arguments[0];
    assert.deepEqual(
      { name: saved.name, gradeOrYear: saved.gradeOrYear, academicYear: saved.academicYear, teachers: saved.teachers, students: saved.students },
      { name: "Grade 8A", gradeOrYear: "8", academicYear: "2026-2027", teachers: [], students: [] },
      "trimmed values and schema defaults reach the service"
    );
    assert.equal(String(saved.institution), institutionId);
    assert.equal(res.status.mock.calls[0].arguments[0], 201);
  });

  it("joinWithCode passes the cleaned code to the service", async () => {
    const findOne = mock.method(JoinCode, "findOne", async () => null);
    const req = { user: { _id: "u1", institution: null }, body: { code: "  abcd1234  " } };
    await assert.rejects(run(joinWithCodeSchema, classes.joinWithCode, req), { statusCode: 404 });
    assert.equal(findOne.mock.calls[0].arguments[0].code, "ABCD1234");
  });
});
