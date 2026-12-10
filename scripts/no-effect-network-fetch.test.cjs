const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const sourceRoot = path.resolve(__dirname, "..", "src");
const roots = [path.join(sourceRoot, "routes"), path.join(sourceRoot, "features")];
const networkCall = /^(fetch|apiV1Fetch)$/;

function sourceFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(fullPath) : /\.[jt]sx?$/.test(entry.name) ? [fullPath] : [];
  });
}

function callName(expression) {
  if (ts.isIdentifier(expression)) return expression.text;
  if (ts.isPropertyAccessExpression(expression)) {
    const left = callName(expression.expression);
    return left === "v1Api" || left.startsWith("v1Api.")
      ? `${left}.${expression.name.text}`
      : expression.name.text;
  }
  return "";
}

test("route and feature effects do not perform direct network requests", () => {
  const violations = [];
  for (const root of roots) {
    for (const filePath of sourceFiles(root)) {
      const source = fs.readFileSync(filePath, "utf8");
      const ast = ts.createSourceFile(filePath, source, ts.ScriptTarget.Latest, true);
      function visit(node) {
        if (
          ts.isCallExpression(node) &&
          ts.isIdentifier(node.expression) &&
          node.expression.text === "useEffect" &&
          node.arguments.length > 0
        ) {
          const callback = node.arguments[0];
          function visitEffect(effectNode) {
            if (ts.isCallExpression(effectNode)) {
              const name = callName(effectNode.expression);
              if (networkCall.test(name) || name.startsWith("v1Api.")) {
                const { line } = ast.getLineAndCharacterOfPosition(effectNode.getStart(ast));
                violations.push(`${path.relative(sourceRoot, filePath)}:${line + 1}: ${name}`);
              }
            }
            ts.forEachChild(effectNode, visitEffect);
          }
          visitEffect(callback);
        }
        ts.forEachChild(node, visit);
      }
      visit(ast);
    }
  }
  assert.deepEqual(violations, [], "move effect network requests to TanStack Query hooks");
});
