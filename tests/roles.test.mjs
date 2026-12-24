import test from "node:test";
import assert from "node:assert/strict";
import { selectRole, verifiedRoles } from "../src/lib/roles.ts";

test("unknown or forged roles never become authorized", () => {
  assert.deepEqual(
    verifiedRoles(["CUSTOMER", "OWNER", "PROVIDER", "PROVIDER"]),
    ["CUSTOMER", "PROVIDER"],
  );
  assert.equal(selectRole(["CUSTOMER"], "PROVIDER"), "CUSTOMER");
  assert.equal(selectRole([], "ADMIN"), null);
  assert.deepEqual(verifiedRoles("ADMIN"), []);
});
test("valid active workspace and ADMIN priority", () => {
  assert.equal(selectRole(["CUSTOMER", "PROVIDER"], "CUSTOMER"), "CUSTOMER");
  assert.equal(selectRole(["CUSTOMER", "PROVIDER"], "PROVIDER"), "PROVIDER");
  assert.equal(selectRole(["ADMIN", "CUSTOMER"], "CUSTOMER"), "ADMIN");
  assert.equal(selectRole(["PROVIDER"], null), "PROVIDER");
});
