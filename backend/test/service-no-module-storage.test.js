const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const serviceDirectory = path.resolve(__dirname, "../src/services");

function filesBelow(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    return entry.isDirectory() ? filesBelow(fullPath) : entry.isFile() && entry.name.endsWith(".js") ? [fullPath] : [];
  });
}

test("services do not declare module-level mutable business storage", () => {
  const violations = [];
  const declaration = /^(?:const|let|var)\s+(\w+)\s*=\s*(?:new\s+(?:Map|Set)\s*\(|\[\s*\])/gm;

  for (const file of filesBelow(serviceDirectory)) {
    const source = fs.readFileSync(file, "utf8");
    for (const match of source.matchAll(declaration)) {
      const name = match[1];
      const initializer = match[0];
      // Literal lookup/config sets are fine; these are state stores only when mutated/read as a registry.
      const tail = source.slice(match.index + initializer.length);
      const mapOrSetStorage = /new\s+(?:Map|Set)/.test(initializer)
        && new RegExp(`\\b${name}\\.(?:set|add|delete|clear)\\s*\\(`).test(tail);
      const arrayStorage = /\[\s*\]/.test(initializer)
        && new RegExp(`\\b${name}\\.(?:push|unshift|splice|pop|shift)\\s*\\(`).test(tail);
      if (mapOrSetStorage || arrayStorage) {
        violations.push(`${path.relative(serviceDirectory, file)}:${name}`);
      }
    }
  }

  assert.deepEqual(violations, [], `Module-level mutable service storage found: ${violations.join(", ")}`);
});
