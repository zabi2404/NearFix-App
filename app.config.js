const fs = require("node:fs");
const path = require("node:path");

// Use the same deployed Gen 2 backend as the web project. No AWS keys are needed.
module.exports = ({ config }) => {
  const outputsPath =
    process.env.NEARFIX_AMPLIFY_OUTPUTS_FILE ||
    path.join(__dirname, "amplify_outputs.json");
  const amplifyOutputs = fs.existsSync(outputsPath)
    ? JSON.parse(fs.readFileSync(outputsPath, "utf8"))
    : null;
  const requireBackend = process.env.NEARFIX_REQUIRE_BACKEND === "1";
  if (
    requireBackend &&
    (!amplifyOutputs?.auth ||
      !amplifyOutputs?.data ||
      !(amplifyOutputs?.auth?.oauth?.redirect_sign_in_uri ?? []).includes(
        "nearfixapp://callback/",
      ) ||
      !(amplifyOutputs?.auth?.oauth?.redirect_sign_out_uri ?? []).includes(
        "nearfixapp://signout/",
      ))
  ) {
    throw new Error(
      "Configured native build requires matching auth, data and native OAuth callbacks in development outputs.",
    );
  }
  const enableTestUploads = process.env.NEARFIX_ENABLE_TEST_UPLOADS === "1";
  return {
    ...config,
    extra: { ...config.extra, amplifyOutputs, enableTestUploads },
  };
};
