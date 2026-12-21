import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  addCommentSchema,
  approveReviewSchema,
  requestChangesSchema,
  sourceReferenceInputSchema,
  sourceReferencesField,
  submitReviewSchema,
} from "../../src/modules/review/review.schemas.js";
import { assertNotInReview, canApproveReview } from "../../src/modules/review/review.service.js";
import { ROLES } from "../../src/modules/users/user.roles.js";

describe("review schemas", () => {
  it("accepts a valid NDMA source reference with https URL", () => {
    const parsed = sourceReferenceInputSchema.parse({
      title: "National School Safety Policy Guidelines",
      organization: "NDMA, Government of India",
      url: "https://ndma.gov.in/",
      section: "Preparedness",
      year: 2016,
      notes: "Official school framework.",
    });
    assert.equal(parsed.title, "National School Safety Policy Guidelines");
    assert.equal(parsed.year, 2016);
  });

  it("rejects non-https source reference URLs and unknown fields", () => {
    assert.throws(() =>
      sourceReferenceInputSchema.parse({
        title: "Unsafe Link",
        organization: "Org",
        url: "http://example.com/doc",
      })
    );
    assert.throws(() =>
      sourceReferenceInputSchema.parse({
        title: "Bad JS Link",
        organization: "Org",
        url: "javascript:alert(1)",
      })
    );
    assert.throws(() =>
      sourceReferenceInputSchema.parse({
        title: "Extra Field",
        organization: "Org",
        extra: true,
      })
    );
  });

  it("caps source references at 10 entries", () => {
    const makeRef = (i) => ({ title: `Reference ${i}`, organization: "NDMA" });
    assert.equal(sourceReferencesField.parse(Array.from({ length: 10 }, (_, i) => makeRef(i))).length, 10);
    assert.throws(() => sourceReferencesField.parse(Array.from({ length: 11 }, (_, i) => makeRef(i))));
  });

  it("requires comment of at least 3 chars for request changes and comments", () => {
    assert.throws(() => requestChangesSchema.parse({ comment: "no" }));
    assert.equal(requestChangesSchema.parse({ comment: "Please clarify exits.", expectedVersion: 2 }).expectedVersion, 2);
    assert.throws(() => addCommentSchema.parse({ body: "hi" }));
    assert.equal(addCommentSchema.parse({ body: "Checked source link." }).body, "Checked source link.");
    assert.deepEqual(submitReviewSchema.parse({}), {});
    assert.equal(approveReviewSchema.parse({ expectedVersion: 3 }).expectedVersion, 3);
  });
});

describe("review governance helpers", () => {
  const superA = { _id: "u1", role: ROLES.SUPER_ADMIN, institution: null };
  const superB = { _id: "u2", role: ROLES.SUPER_ADMIN, institution: null };
  const instA = { _id: "u3", role: ROLES.INSTITUTION_ADMIN, institution: "inst1" };
  const instB = { _id: "u4", role: ROLES.INSTITUTION_ADMIN, institution: "inst1" };
  const instOther = { _id: "u5", role: ROLES.INSTITUTION_ADMIN, institution: "inst2" };
  const teacher = { _id: "u6", role: ROLES.TEACHER, institution: "inst1" };

  it("prevents self-approval and enforces scope/institution boundaries", () => {
    const instDoc = {
      status: "in_review",
      scope: "institution",
      institution: "inst1",
      updatedBy: "u3",
      review: { submittedBy: "u3" },
    };
    assert.equal(canApproveReview(instA, instDoc), false);
    assert.equal(canApproveReview(instB, instDoc), true);
    assert.equal(canApproveReview(instOther, instDoc), false);
    assert.equal(canApproveReview(teacher, instDoc), false);
    assert.equal(canApproveReview(superA, instDoc), true);

    const globalDoc = {
      status: "in_review",
      scope: "global",
      institution: null,
      updatedBy: "u1",
      review: { submittedBy: "u1" },
    };
    assert.equal(canApproveReview(superA, globalDoc), false);
    assert.equal(canApproveReview(instA, globalDoc), false);
    assert.equal(canApproveReview(superB, globalDoc), true);
  });

  it("blocks edits while in_review", () => {
    assert.throws(() => assertNotInReview({ status: "in_review" }, "module"), /in review/i);
    assert.doesNotThrow(() => assertNotInReview({ status: "draft" }, "module"));
    assert.doesNotThrow(() => assertNotInReview({ status: "published" }, "module"));
  });
});
