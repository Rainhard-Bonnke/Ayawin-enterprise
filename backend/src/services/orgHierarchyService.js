const crypto = require("crypto");
const pool = require("../db");

function mapNode(row) {
  return { id: row.id, companyId: row.company_id, name: row.name, type: row.type,
    parentId: row.parent_id, branchId: row.branch_id, metadata: row.metadata, createdAt: row.created_at };
}

async function createOrgNode({ companyId, name, type, parentId = null, branchId = null, metadata = {} }, db = pool) {
  if (!companyId || !name || !type) throw new Error("companyId, name, and type are required");
  const cleanName = String(name).trim();
  if (!cleanName || cleanName.length > 160) throw new Error("name must be between 1 and 160 characters");
  const normalizedType = String(type).toLowerCase();
  if (!/^[a-z][a-z_]{1,39}$/.test(normalizedType)) throw new Error("type is invalid");
  if (parentId) {
    const parent = await db.query("SELECT id FROM erp_org_hierarchy_nodes WHERE id=$1 AND company_id=$2", [parentId, companyId]);
    if (!parent.rows[0]) throw new Error("Parent org unit was not found in the same company hierarchy");
  }
  const result = await db.query(
    `INSERT INTO erp_org_hierarchy_nodes(id, company_id, name, type, parent_id, branch_id, metadata)
     VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb) RETURNING *`,
    [crypto.randomUUID(), companyId, cleanName, normalizedType, parentId, branchId, JSON.stringify(metadata && typeof metadata === "object" ? metadata : {})],
  );
  return mapNode(result.rows[0]);
}

async function listOrgHierarchy(companyId, db = pool) {
  if (!companyId) throw new Error("companyId is required to list the organization hierarchy");
  const result = await db.query("SELECT * FROM erp_org_hierarchy_nodes WHERE company_id=$1 ORDER BY created_at, name", [companyId]);
  return result.rows.map(mapNode);
}

async function buildOrgTree(companyId, db = pool) {
  const nodes = await listOrgHierarchy(companyId, db);
  const byId = new Map(nodes.map((node) => [node.id, { ...node, children: [] }]));
  for (const node of byId.values()) if (node.parentId && byId.has(node.parentId)) byId.get(node.parentId).children.push(node);
  return [...byId.values()].filter((node) => !node.parentId);
}

async function validateHierarchy(companyId, db = pool) {
  const nodes = await listOrgHierarchy(companyId, db);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  for (const node of nodes) {
    if (node.parentId && !byId.has(node.parentId)) return { valid: false, reason: `Missing parent for ${node.name}` };
    if (node.parentId === node.id) return { valid: false, reason: `Self-parent loop detected for ${node.name}` };
  }
  return { valid: true, nodes };
}

module.exports = { createOrgNode, listOrgHierarchy, buildOrgTree, validateHierarchy };
