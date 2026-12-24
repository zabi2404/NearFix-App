import test from "node:test";
import assert from "node:assert/strict";
import {
  availableActions,
  bookingPatch,
  otherParticipant,
} from "../src/lib/bookingLifecycle.ts";
const now = new Date("2026-12-24T00:00:00Z");
const base = {
  userId: "customer",
  providerUserId: "provider",
  status: "PENDING",
  changeStatus: "NONE",
  location: "Original",
  agreedPrice: 500,
  scheduledAt: "2027-01-02T10:00:00Z",
};
test("only the assigned provider can accept; admin and unrelated accounts cannot act", () => {
  assert.deepEqual(availableActions(base, "PROVIDER", "provider"), [
    "PROPOSE",
    "ACCEPT",
    "DECLINE",
  ]);
  assert.deepEqual(availableActions(base, "CUSTOMER", "customer"), ["CANCEL"]);
  assert.deepEqual(availableActions(base, "PROVIDER", "other"), []);
  assert.deepEqual(availableActions(base, "ADMIN", "provider"), []);
  assert.throws(
    () => bookingPatch(base, "CUSTOMER", "customer", "ACCEPT"),
    /no longer available/,
  );
});
test("proposed terms are not applied until the actual customer approves", () => {
  const proposed = bookingPatch(
    base,
    "PROVIDER",
    "provider",
    "PROPOSE",
    {
      location: "New",
      scheduledAt: "2027-01-03T10:00:00Z",
      price: 700,
      note: "Reschedule",
    },
    now,
  );
  assert.equal(proposed.location, undefined);
  assert.equal(proposed.agreedPrice, undefined);
  assert.equal(proposed.changeStatus, "PENDING");
  const pending = { ...base, ...proposed };
  assert.deepEqual(availableActions(pending, "PROVIDER", "provider"), []);
  assert.throws(
    () => bookingPatch(pending, "PROVIDER", "provider", "APPROVE"),
    /no longer available/,
  );
  const approved = bookingPatch(pending, "CUSTOMER", "customer", "APPROVE");
  assert.equal(approved.location, "New");
  assert.equal(approved.agreedPrice, 700);
  assert.equal(approved.changeStatus, "NONE");
  assert.equal(approved.proposedPrice, null);
  const rejected = bookingPatch(pending, "CUSTOMER", "customer", "REJECT");
  assert.equal(rejected.agreedPrice, undefined);
  assert.equal(rejected.changeStatus, "REJECTED");
});
test("only valid status transitions can be requested and completion is terminal", () => {
  assert.throws(
    () => bookingPatch(base, "PROVIDER", "provider", "COMPLETE"),
    /no longer available/,
  );
  const accepted = {
    ...base,
    ...bookingPatch(base, "PROVIDER", "provider", "ACCEPT"),
  };
  const arrived = {
    ...accepted,
    ...bookingPatch(accepted, "PROVIDER", "provider", "ARRIVE", undefined, now),
  };
  assert.ok(
    !availableActions(arrived, "PROVIDER", "provider").includes("ARRIVE"),
  );
  const started = {
    ...arrived,
    ...bookingPatch(arrived, "PROVIDER", "provider", "START", undefined, now),
  };
  const completed = {
    ...started,
    ...bookingPatch(
      started,
      "PROVIDER",
      "provider",
      "COMPLETE",
      undefined,
      now,
    ),
  };
  assert.equal(completed.status, "COMPLETED");
  assert.deepEqual(availableActions(completed, "CUSTOMER", "customer"), []);
  assert.deepEqual(availableActions(completed, "PROVIDER", "provider"), []);
});
test("cancel clears pending proposals and conversation rejects third parties", () => {
  const cancelled = bookingPatch(
    { ...base, changeStatus: "PENDING" },
    "CUSTOMER",
    "customer",
    "CANCEL",
  );
  assert.equal(cancelled.status, "CANCELED");
  assert.equal(cancelled.proposedPrice, null);
  assert.equal(otherParticipant(base, "provider"), "customer");
  assert.equal(otherParticipant(base, "customer"), "provider");
  assert.throws(() => otherParticipant(base, "stranger"), /does not belong/);
});
