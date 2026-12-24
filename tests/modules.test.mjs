import test from "node:test";
import assert from "node:assert/strict";
import {
  requireReviewable,
  normalizeTestApplication,
  supportMessage,
  assertPhoto,
} from "../src/lib/moduleGuards.ts";
test("review requires the correct customer, completed booking, one per booking and valid rating", () => {
  const booking = { userId: "customer", status: "COMPLETED" };
  assert.doesNotThrow(() =>
    requireReviewable(booking, "customer", false, 5, "Good service"),
  );
  assert.throws(() => requireReviewable(booking, "stranger", false, 5, ""));
  assert.throws(() =>
    requireReviewable(
      { ...booking, status: "PENDING" },
      "customer",
      false,
      5,
      "",
    ),
  );
  assert.throws(() => requireReviewable(booking, "customer", true, 5, ""));
  assert.throws(() => requireReviewable(booking, "customer", false, 6, ""));
});
test("synthetic provider application normalizes and validates input fields", () => {
  const result = normalizeTestApplication({
    businessName: " Test shop ",
    serviceArea: " Test area ",
    legalName: " Test User ",
    cnic: "00000-0000000-0",
  });
  assert.equal(result.CNICNumber, "0000000000000");
  assert.equal(result.businessName, "Test shop");
  assert.throws(() =>
    normalizeTestApplication({
      businessName: "",
      serviceArea: "Area",
      legalName: "Name",
      cnic: "123",
    }),
  );
});
test("support and uploads reject invalid input", () => {
  assert.equal(supportMessage("  Help with booking  "), "Help with booking");
  assert.throws(() => supportMessage("short"));
  assert.doesNotThrow(() => assertPhoto("image/jpeg", 1024));
  assert.throws(() => assertPhoto("application/pdf", 1024));
  assert.throws(() => assertPhoto("image/png", 9 * 1024 * 1024));
});
