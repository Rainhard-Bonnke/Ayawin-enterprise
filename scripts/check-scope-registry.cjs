const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const scopePath = path.join(root, "docs", "SCOPE.md");
const statusPath = path.join(root, "docs", "STATUS.md");
const registryPath = path.join(root, "src", "config", "modules.ts");
const registryTestsPath = path.join(root, "src", "config", "modules.test.ts");
const permissionMigrationPath = path.join(
  root,
  "backend",
  "migrations",
  "146_canonical_scope_permissions.sql",
);

function readSource(file) {
  const filePath = path.join(root, file);
  return ts.createSourceFile(
    filePath,
    fs.readFileSync(filePath, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
}

function declarationInitializer(sourceFile, name) {
  for (const statement of sourceFile.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && declaration.name.text === name) {
        return declaration.initializer;
      }
    }
  }
  throw new Error(`Missing declaration ${name}`);
}

function findVariableDeclaration(sourceFile, name) {
  let found;
  function visit(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === name) {
      found = node;
    }
    if (!found) ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  return found;
}

function property(object, name) {
  if (!object || !ts.isObjectLiteralExpression(object)) return undefined;
  return object.properties.find(
    (item) =>
      (ts.isPropertyAssignment(item) || ts.isMethodDeclaration(item)) &&
      item.name &&
      ((ts.isIdentifier(item.name) && item.name.text === name) ||
        (ts.isStringLiteral(item.name) && item.name.text === name)),
  )?.initializer;
}

function stringValue(node) {
  return node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
    ? node.text
    : undefined;
}

function stringArray(node) {
  if (!node || !ts.isArrayLiteralExpression(node)) return [];
  return node.elements.map(stringValue).filter((value) => value !== undefined);
}

function splitTopLevel(value, separator) {
  const pieces = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < value.length; index += 1) {
    if (value[index] === "(") depth += 1;
    if (value[index] === ")") depth -= 1;
    if (value[index] === separator && depth === 0) {
      pieces.push(value.slice(start, index).trim());
      start = index + 1;
    }
  }
  pieces.push(value.slice(start).trim());
  return pieces.filter(Boolean);
}

function scopeTree(scopeText) {
  const prefixToId = {
    SALES: "sales",
    INVENTORY: "inventory",
    "FINANCE AND ACCOUNTING": "finance",
    "PURCHASE AND PROCUREMENT": "procurement",
    "HUMAN RESOURCE": "hr",
    PLATFORM: "platform",
  };
  const result = [];
  for (const line of scopeText.split(/\r?\n/)) {
    const match = line.match(
      /^(SALES|INVENTORY|FINANCE AND ACCOUNTING|PURCHASE AND PROCUREMENT|HUMAN RESOURCE|PLATFORM):\s*(.+)$/,
    );
    if (!match) continue;
    const moduleId = prefixToId[match[1]];
    const titles = splitTopLevel(match[2], ";").map((item) => item.split(" (")[0]);
    result.push({ moduleId, titles });
  }
  return result;
}

function registryTree(registrySource) {
  const definitions = declarationInitializer(registrySource, "registryDefinitions");
  if (!definitions || !ts.isArrayLiteralExpression(definitions)) {
    throw new Error("registryDefinitions must be an array literal");
  }
  return definitions.elements.map((moduleNode) => {
    const moduleId = stringValue(property(moduleNode, "id"));
    const title = stringValue(property(moduleNode, "title"));
    const entries = property(moduleNode, "entries");
    const links = property(moduleNode, "crossLinks");
    if (!moduleId || !title || !entries || !ts.isArrayLiteralExpression(entries)) {
      throw new Error(`Invalid registry module ${moduleId || "unknown"}`);
    }
    const items = entries.elements.map((entryNode, order) => {
      if (!ts.isCallExpression(entryNode) || !ts.isIdentifier(entryNode.expression)) {
        throw new Error(`Invalid entry in ${moduleId}`);
      }
      const [idNode, titleNode, routeNode, , actionsNode, documentsNode] = entryNode.arguments;
      return {
        kind: "entry",
        order,
        id: stringValue(idNode),
        title: stringValue(titleNode),
        route: stringValue(routeNode),
        actions: stringArray(actionsNode),
        documentTypes: stringArray(documentsNode),
      };
    });
    if (links && ts.isArrayLiteralExpression(links)) {
      for (const linkNode of links.elements) {
        if (!ts.isCallExpression(linkNode) || !ts.isIdentifier(linkNode.expression)) {
          throw new Error(`Invalid cross-link in ${moduleId}`);
        }
        const [idNode, titleNode, routeNode, permissionsNode, orderNode, documentsNode] =
          linkNode.arguments;
        if (!orderNode || !ts.isNumericLiteral(orderNode)) {
          throw new Error(`Cross-link ${stringValue(idNode)} must declare its sidebar order`);
        }
        items.push({
          kind: "crossLink",
          order: Number(orderNode.text),
          id: stringValue(idNode),
          title: stringValue(titleNode),
          route: stringValue(routeNode),
          permissionCodes: stringArray(permissionsNode),
          documentTypes: stringArray(documentsNode),
        });
      }
    }
    items.sort((left, right) => left.order - right.order);
    return { moduleId, title, items };
  });
}

function statusRows(statusText) {
  return statusText.split(/\r?\n/).flatMap((line) => {
    const match = line.match(
      /^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*(Built|Partial|Not built)\s*\|\s*([^|]+?)\s*\|$/,
    );
    return match
      ? [
          {
            moduleTitle: match[1].trim(),
            title: match[2].trim(),
            status: match[3],
            evidence: match[4].trim(),
          },
        ]
      : [];
  });
}

function fail(message) {
  console.error(`Scope check failed: ${message}`);
  process.exitCode = 1;
}

const scopeText = fs.readFileSync(scopePath, "utf8");
const registrySource = readSource("src/config/modules.ts");
const registryTests = readSource("src/config/modules.test.ts");
const modules = registryTree(registrySource);
const expectedTree = scopeTree(scopeText);
const moduleTitles = new Map(modules.map((module) => [module.moduleId, module.title]));

if (expectedTree.length !== modules.length) {
  fail(`SCOPE.md declares ${expectedTree.length} modules; registry declares ${modules.length}`);
}
for (let index = 0; index < expectedTree.length; index += 1) {
  const expected = expectedTree[index];
  const actual = modules[index];
  if (!actual || expected.moduleId !== actual.moduleId) {
    fail(`Module order mismatch at ${expected.moduleId}`);
    continue;
  }
  const actualTitles = actual.items.map((item) => item.title);
  if (JSON.stringify(expected.titles) !== JSON.stringify(actualTitles)) {
    fail(
      `${actual.title} tree differs from SCOPE.md: expected ${JSON.stringify(expected.titles)}, got ${JSON.stringify(actualTitles)}`,
    );
  }
}

const canonicalEntries = modules.flatMap((module) =>
  module.items
    .filter((item) => item.kind === "entry")
    .map((item) => ({ ...item, moduleId: module.moduleId })),
);
const crossLinks = modules.flatMap((module) =>
  module.items
    .filter((item) => item.kind === "crossLink")
    .map((item) => ({ ...item, moduleId: module.moduleId })),
);
const routes = canonicalEntries.map((entry) => entry.route);
const entryIds = canonicalEntries.map((entry) => `${entry.moduleId}/${entry.id}`);
if (new Set(routes).size !== routes.length) fail("Canonical registry routes are not unique");
if (new Set(entryIds).size !== entryIds.length) fail("Canonical registry entry IDs are not unique");
if (registrySource.text.toLowerCase().includes("provisional")) {
  fail("The registry still contains provisional-status wording");
}

const redirectMap = declarationInitializer(registrySource, "legacyRouteRedirects");
const routeDirectory = path.join(root, "src", "routes");
const routePaths = new Set(
  fs
    .readdirSync(routeDirectory)
    .filter((name) => name.endsWith(".tsx"))
    .map((name) => {
      const source = fs.readFileSync(path.join(routeDirectory, name), "utf8");
      const route = source.match(/createFileRoute\("([^"]+)"\)/)?.[1];
      return route?.replace(/^\/_app(?=\/|$)/, "") || (route ? "/" : undefined);
    })
    .filter(Boolean),
);
if (redirectMap && ts.isObjectLiteralExpression(redirectMap)) {
  for (const alias of redirectMap.properties) {
    if (!ts.isPropertyAssignment(alias)) continue;
    const aliasPath = alias.name && ts.isStringLiteral(alias.name) ? alias.name.text : undefined;
    const target = stringValue(alias.initializer);
    if (!aliasPath || !target) {
      fail("Every legacy redirect must map a string path to a string URL");
      continue;
    }
    const targetPath = target.split("?")[0];
    if (
      !routePaths.has(targetPath) &&
      !canonicalEntries.some((entry) => entry.route.split("?")[0] === targetPath)
    ) {
      fail(`Legacy URL ${aliasPath} points to a missing route: ${targetPath}`);
    }
  }
}

const documents = new Set([
  ...canonicalEntries.flatMap((entry) => entry.documentTypes),
  ...crossLinks.flatMap((link) => link.documentTypes),
]);
const catalogueDeclaration = findVariableDeclaration(registryTests, "catalogue");
const catalogueCall = catalogueDeclaration?.initializer;
const catalogueArray =
  catalogueCall && ts.isNewExpression(catalogueCall) ? catalogueCall.arguments?.[0] : undefined;
const expectedDocuments = new Set(stringArray(catalogueArray));
if (
  documents.size !== expectedDocuments.size ||
  [...expectedDocuments].some((document) => !documents.has(document))
) {
  const missing = [...expectedDocuments].filter((document) => !documents.has(document));
  const extra = [...documents].filter((document) => !expectedDocuments.has(document));
  fail(
    `Registry documentTypes differ from the document catalogue test (missing: ${missing.join(", ")}; extra: ${extra.join(", ")})`,
  );
}

const statusText = fs.readFileSync(statusPath, "utf8");
const rows = statusRows(statusText);
const expectedRows = modules.flatMap((module) =>
  module.items.map((item) => ({ moduleTitle: module.title, title: item.title })),
);
const statusKey = (row) => `${row.moduleTitle}/${row.title}`;
const actualStatusKeys = rows.map(statusKey);
if (
  rows.length !== expectedRows.length ||
  new Set(actualStatusKeys).size !== actualStatusKeys.length
) {
  fail(`docs/STATUS.md has ${rows.length} unique rows; expected ${expectedRows.length}`);
}
for (const expected of expectedRows) {
  const row = rows.find((candidate) => statusKey(candidate) === statusKey(expected));
  if (!row) {
    fail(`docs/STATUS.md is missing ${statusKey(expected)}`);
    continue;
  }
  if (!row.evidence.includes("../src/")) fail(`${statusKey(row)} has no source evidence link`);
  if (row.status === "Not built" && !row.evidence.includes("PlannedModulePage.tsx")) {
    fail(`${statusKey(row)} is Not built without linking the standard fallback`);
  }
}
for (const row of rows) {
  if (
    !moduleTitles.has([...modules].find((module) => module.title === row.moduleTitle)?.moduleId)
  ) {
    fail(`docs/STATUS.md contains an unknown module: ${row.moduleTitle}`);
  }
}

const documentEngineSource = fs.readFileSync(
  path.join(root, "backend", "src", "services", "documentEngine.js"),
  "utf8",
);
const supportedDocumentMatch = documentEngineSource.match(
  /const SUPPORTED_DOCUMENT_TYPES = new Set\(\[([\s\S]*?)\]\);/,
);
const supportedDocumentTypes = new Set(
  [...(supportedDocumentMatch?.[1].matchAll(/"([^"]+)"/g) || [])].map((match) => match[1]),
);

for (const row of rows) {
  if (row.status !== "Built") continue;
  const registryItem = canonicalEntries.find(
    (entry) => entry.moduleId === [...modules].find((module) => module.title === row.moduleTitle)?.moduleId
      && entry.title === row.title,
  );
  if (!registryItem) {
    fail(`Built row ${statusKey(row)} has no registry screen`);
    continue;
  }
  for (const documentType of registryItem.documentTypes) {
    if (!supportedDocumentTypes.has(documentType)) {
      fail(`Built row ${statusKey(row)} declares unsupported document ${documentType}`);
    }
  }
  if (!row.evidence.includes("../backend/") || !row.evidence.includes("../e2e/")) {
    fail(`Built row ${statusKey(row)} lacks API/backend and browser evidence links`);
  }
}

for (const supportedDocumentType of supportedDocumentTypes) {
  if (!documents.has(supportedDocumentType)) {
    fail(`Document engine supports ${supportedDocumentType}, but no registry screen offers it`);
  }
}

const statusLinks = [...statusText.matchAll(/\]\(([^)]+)\)/g)].map((match) =>
  path.resolve(path.dirname(statusPath), match[1]),
);
for (const link of statusLinks) {
  if (!fs.existsSync(link))
    fail(`Broken docs/STATUS.md evidence link: ${path.relative(root, link)}`);
}

const permissionMigration = fs.readFileSync(permissionMigrationPath, "utf8");
if (!permissionMigration.includes("ARRAY['view']::TEXT[] || registry.actions")) {
  fail("Canonical permissions are not generated from the current view/action registry");
}
for (const entry of canonicalEntries) {
  if (!permissionMigration.includes(`('${entry.moduleId}', '${entry.id}',`)) {
    fail(`Permission migration is missing ${entry.moduleId}.${entry.id}`);
  }
  if (!entry.actions.every((action) => ["create", "edit", "approve", "manage"].includes(action))) {
    fail(`Unsupported action found in ${entry.moduleId}.${entry.id}`);
  }
}
for (const link of crossLinks) {
  const targetPath = link.route.split("?")[0];
  if (!canonicalEntries.some((entry) => entry.route.split("?")[0] === targetPath)) {
    fail(`Cross-link ${link.id} has no canonical target entry`);
  }
  for (const permission of link.permissionCodes) {
    if (
      !canonicalEntries.some((entry) =>
        [...entry.actions, "view"].some((action) => {
          const suffix = action === "view" ? ".view" : `.${action}`;
          return `${entry.moduleId}.${entry.id.replace(/-/g, "_")}${suffix}` === permission;
        }),
      )
    ) {
      fail(`Cross-link ${link.id} references an unregistered permission ${permission}`);
    }
  }
}

if (process.exitCode) process.exit(1);
console.log(
  `Scope check passed: ${expectedRows.length} sidebar rows, ${documents.size} document types, and canonical permission mappings verified.`,
);
