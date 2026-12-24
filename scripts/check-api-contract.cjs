// Static comparison against the web repository's generated GraphQL operations.
// This is not a deployed-schema or authorization test.
const fs = require("node:fs");
const path = require("node:path");
const web = process.argv[2];
if (!web) {
  console.error(
    "Usage: node scripts/check-api-contract.cjs /path/to/NearFix-web",
  );
  process.exit(1);
}
const webGraphql = ["queries.ts", "mutations.ts"]
  .map((file) => fs.readFileSync(path.join(web, "src/graphql", file), "utf8"))
  .join("\n");
const operations = (source) =>
  [
    ...source.matchAll(
      /\b(query|mutation)\s+\w+\s*(?:\([^{}]*?\))?\s*\{\s*(\w+)\s*[(\{]/gs,
    ),
  ].map((m) => `${m[1]} ${m[2]}`);
const webOps = new Set(operations(webGraphql));
const mobile = fs
  .readdirSync(path.join(__dirname, "..", "src", "data"))
  .filter((p) => p.endsWith(".ts"))
  .map((p) =>
    fs.readFileSync(path.join(__dirname, "..", "src", "data", p), "utf8"),
  )
  .join("\n");
const used = [...new Set(operations(mobile))].sort();
const missing = used.filter((op) => !webOps.has(op));
console.log(
  `Checked ${used.length} distinct mobile operations against the web codegen.`,
);
if (missing.length) {
  console.error("Missing operations: " + missing.join(", "));
  process.exitCode = 1;
} else {
  console.log("All operation roots found.");
}
