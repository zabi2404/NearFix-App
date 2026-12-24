import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
test("backend preflight rejects missing config and verifies synthetic callbacks without echoing config", () => {
  const dir = mkdtempSync(join(tmpdir(), "nearfix-config-"));
  try {
    const filepath = join(dir, "outputs.json");
    const check = () =>
      spawnSync(process.execPath, ["scripts/check-backend.cjs"], {
        env: { ...process.env, NEARFIX_AMPLIFY_OUTPUTS_FILE: filepath },
        encoding: "utf8",
      });
    assert.equal(check().status, 1);
    writeFileSync(
      filepath,
      JSON.stringify({
        auth: {
          oauth: {
            redirect_sign_in_uri: ["nearfixapp://callback/"],
            redirect_sign_out_uri: ["nearfixapp://signout/"],
          },
        },
        data: { testMarker: "synthetic-do-not-print" },
      }),
    );
    const result = check();
    assert.equal(result.status, 0);
    assert.ok(result.stdout.includes('"nativeSignInCallback":true'));
    assert.ok(!result.stdout.includes("synthetic-do-not-print"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
