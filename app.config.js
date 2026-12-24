const fs = require('node:fs');
const path = require('node:path');

// Use the same deployed Gen 2 backend as the web project. No AWS keys are needed.
module.exports = ({ config }) => {
  const outputsPath = path.join(__dirname, 'amplify_outputs.json');
  const amplifyOutputs = fs.existsSync(outputsPath)
    ? JSON.parse(fs.readFileSync(outputsPath, 'utf8'))
    : null;
  return { ...config, extra: { ...config.extra, amplifyOutputs } };
};
