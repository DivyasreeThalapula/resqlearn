import assert from "node:assert/strict";

/** Small helpers for the class, CSV import and join-code integration tests. */
export const classApi = (api) => {
  const call = (method, path, cookie, body) => api.request(method, path, { cookie, body });
  const base = (school) => `/api/institutions/${school._id}/classes`;

  const createClass = async (as, school, body) => {
    const res = await call("POST", base(school), as.cookie, { gradeOrYear: "8", academicYear: "2026-2027", ...body });
    assert.equal(res.status, 201, res.text);
    return res.body.data;
  };

  const createCode = async (as, school, classId, body = {}) => {
    const res = await call("POST", `${base(school)}/${classId}/join-codes`, as.cookie, {
      expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
      maxUses: 5,
      ...body,
    });
    assert.equal(res.status, 201, res.text);
    return res.body.data;
  };

  const requestJoin = async (as, code) => {
    const res = await call("POST", "/api/classes/join", as.cookie, { code });
    assert.equal(res.status, 201, res.text);
    return res.body.data;
  };

  const approve = (as, school, requestId) => call("POST", `${base(school)}/join-requests/${requestId}/approve`, as.cookie);
  const importCsv = (as, school, csv, path = "/import") => call("POST", `${base(school)}${path}`, as.cookie, { csv });

  return { call, base, createClass, createCode, requestJoin, approve, importCsv };
};

export const csvOf = (...rows) => ["name,email,role,class", ...rows].join("\n");
