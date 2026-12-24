const fs = require("node:fs");
const path = require("node:path");
const file =
  process.env.NEARFIX_AMPLIFY_OUTPUTS_FILE ||
  path.join(__dirname, "..", "amplify_outputs.json");
let config = null;
try {
  config = JSON.parse(fs.readFileSync(file, "utf8"));
} catch {
  /* Output booleans only. */
}
const auth = !!config?.auth,
  data = !!config?.data;
const signIn = (config?.auth?.oauth?.redirect_sign_in_uri ?? []).includes(
  "nearfixapp://callback/",
);
const signOut = (config?.auth?.oauth?.redirect_sign_out_uri ?? []).includes(
  "nearfixapp://signout/",
);
console.log(
  JSON.stringify({
    auth,
    data,
    nativeSignInCallback: signIn,
    nativeSignOutCallback: signOut,
  }),
);
if (!auth || !data || !signIn || !signOut) {
  console.error(
    "Use the designated development backend outputs with the native OAuth callback URLs enabled.",
  );
  process.exitCode = 1;
}
