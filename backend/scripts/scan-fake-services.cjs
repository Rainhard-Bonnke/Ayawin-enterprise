const fs = require("fs");
const path = require("path");

const serviceDir = path.resolve(__dirname, "../src/services");
const violations = [];

function scan(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      scan(fullPath);
      continue;
    }
    if (!/\.(js|ts|cjs|mjs)$/.test(entry.name)) continue;
    const source = fs.readFileSync(fullPath, "utf8");
    const moduleArrayPattern = /^\s*(const|let|var)\s+(?:[A-Za-z][A-Za-z0-9_$]*(?:ROWS|REQUESTS|ATTACHMENTS|REMINDERS|APPROVALS|DELEGATIONS|NOTIFICATIONS|DOCUMENTS|WORKFLOWS|ENTITIES|DATA))[A-Za-z0-9_$]*\s*=\s*(\[|Object\.freeze\(\[)/gm;
    const moduleMapPattern = /^\s*(const|let|var)\s+[A-Za-z][A-Za-z0-9_$]*\s*=\s*new\s+(Map|Set)(?:\s*\(|\s*$)/gm;
    const matches = [...source.matchAll(moduleArrayPattern), ...source.matchAll(moduleMapPattern)];
    for (const match of matches) {
      const offset = match.index || 0;
      if (!hasTopLevelScope(source, offset)) continue;
      const declaration = match[0].toUpperCase();
      if (/\b(ALLOWED|VALID|TYPES|TREATMENTS|FIELDS|PROVIDERS|MODES|ENVIRONMENTS|FALLBACK|EVENT|EMPLOYMENT|TEMPLATE|ACTIVITY_TYPES|CODE_CLASS)/.test(declaration)) continue;
      if (/(_TYPES|_TREATMENTS|_FIELDS|_POLICIES|_METHODS|^const PURCHASE|^const ACTIVITY|^const VALID|^const ALLOWED)/.test(declaration)) continue;
      if (/ACTIVITY TYPES|ACTIVITY_TYPES|ACTIVITYTYPES|RATE DIRECTIONS|TAX TREATMENTS|PURCHASE TAX TREATMENTS/.test(declaration)) continue;
      if (/RATE_DIRECTIONS/.test(declaration)) continue;
      const line = source.slice(0, offset).split("\n").length;
      violations.push(`${path.relative(serviceDir, fullPath)}:${line}: ${match[0].trim()}`);
    }
  }
}

const braceDepth = (prefix) => (prefix.match(/{/g) || []).length - (prefix.match(/}/g) || []).length;

function hasTopLevelScope(source, offset) {
  let depth = 0;
  let inString = false;
  let quote = "";
  let escaped = false;
  for (let i = 0; i < offset; i += 1) {
    const char = source[i];
    if (inString) {
      if (escaped) { escaped = false; continue; }
      if (char === "\\") { escaped = true; continue; }
      if (char === quote) inString = false;
      continue;
    }
    if (char === "'" || char === '"' || char === "`") { inString = true; quote = char; continue; }
    if (char === "{") depth += 1;
    if (char === "}") depth = Math.max(0, depth - 1);
  }
  return depth === 0;
}

scan(serviceDir);
if (violations.length) {
  console.error(JSON.stringify({ ok: false, violations }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, serviceFiles: fs.readdirSync(serviceDir).length }));
