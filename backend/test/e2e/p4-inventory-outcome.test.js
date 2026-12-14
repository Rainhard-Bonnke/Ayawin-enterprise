const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const { getTestContext, getItemId, getVendorId, pool } = require("./helpers");
const inventory = require("../../src/services/inventoryService");
const inventoryTransfers = require("../../src/services/inventoryTransferService");
const stocktakes = require("../../src/services/stocktakeService");
const approval = require("../../src/services/approvalWorkflowService");

test("P4 inventory outcome: transfer shortage, stocktake variance, expiry action, reorder and valuation", async () => {
  const context = await getTestContext();
  await pool.runWithTenantContext(context.companyId, async () => {
  const itemId = await getItemId(context.companyId, "COKE-500");
  const vendorId = await getVendorId(context.companyId, `P4-${crypto.randomUUID().slice(0,8)}`);
  const suffix = crypto.randomUUID().slice(0,8).toUpperCase();
  const source = await pool.query(
    `INSERT INTO erp_warehouses (company_id,branch_id,code,name,is_active,is_deleted)
     VALUES ($1,$2,$3,$4,TRUE,FALSE) RETURNING id`,
    [context.companyId, context.branchId, `P4S-${suffix}`, `P4 Source ${suffix}`],
  );
  const destination = await pool.query(
    `INSERT INTO erp_warehouses (company_id,branch_id,code,name,is_active,is_deleted)
     VALUES ($1,$2,$3,$4,TRUE,FALSE) RETURNING id`,
    [context.companyId, context.branchId, `P4D-${suffix}`, `P4 Destination ${suffix}`],
  );
  await pool.query(
    `INSERT INTO erp_stock_on_hand
       (company_id,warehouse_id,item_id,quantity,avg_unit_cost,last_movement_at,is_deleted)
     VALUES ($1,$2,$3,20,40,NOW(),FALSE)
     ON CONFLICT (company_id,warehouse_id,item_id)
     DO UPDATE SET quantity=20,avg_unit_cost=40,last_movement_at=NOW(),is_deleted=FALSE`,
    [context.companyId, source.rows[0].id, itemId],
  );
  await pool.query(
    `INSERT INTO erp_stock_on_hand
       (company_id,warehouse_id,item_id,quantity,avg_unit_cost,last_movement_at,is_deleted)
     VALUES ($1,$2,$3,0,40,NOW(),FALSE)
     ON CONFLICT (company_id,warehouse_id,item_id)
     DO UPDATE SET quantity=0,avg_unit_cost=40,last_movement_at=NOW(),is_deleted=FALSE`,
    [context.companyId, destination.rows[0].id, itemId],
  );

  const dispatched = await inventoryTransfers.dispatchTransfer({
    companyId: context.companyId,
    fromWarehouseId: source.rows[0].id,
    toWarehouseId: destination.rows[0].id,
    lines: [{ item_id: itemId, quantity: 10 }],
    notes: "P4 outcome transfer",
    user: { id: context.userId, role_name: "System Administrator" },
  });
  const transfer = await inventoryTransfers.getTransfer(context.companyId, dispatched.id);
  await inventoryTransfers.receiveTransfer({
    companyId: context.companyId,
    transferId: dispatched.id,
    lines: transfer.lines.map((line) => ({
      transfer_line_id: line.id,
      received_quantity: 8,
      damaged_quantity: 1,
      complete: true,
    })),
    notes: "P4 outcome shortage and damage",
    user: { id: context.reviewerId, role_name: "System Administrator" },
  });

  const session = await stocktakes.startStocktake({
    companyId: context.companyId,
    warehouseId: destination.rows[0].id,
    title: "P4 outcome stocktake",
    user: { id: context.userId, role_name: "System Administrator" },
  });
  const detail = await stocktakes.getStocktake(
    context.companyId,
    session.id,
    { id: context.userId, role_name: "System Administrator" },
    { includeExpected: true },
  );
  await approval.ensureApprovalWorkflow({
    companyId: context.companyId,
    documentType: "inventory.stocktake_variance",
    name: "P4 outcome stocktake reviewer",
    steps: [{ stepOrder: 1, approverType: "user", approverId: context.reviewerId, minAmount: 0 }],
  });
  await stocktakes.submitStocktake({
    companyId: context.companyId,
    stocktakeId: session.id,
    counts: detail.lines.map((line) => ({
      line_id: line.id,
      counted_quantity: line.item_id === itemId ? 9 : Number(line.expected_quantity || 0),
      notes: line.item_id === itemId ? "P4 variance fixture" : null,
    })),
    user: { id: context.userId, role_name: "System Administrator" },
  });
  await stocktakes.reviewStocktake({
    companyId: context.companyId,
    stocktakeId: session.id,
    decision: "approve",
    note: "P4 independent stocktake approval",
    user: { id: context.reviewerId, role_name: "System Administrator" },
  });

  const nearExpiry = await pool.query(
    `INSERT INTO erp_inventory_lots
       (company_id,warehouse_id,item_id,batch_no,expiry_date,quantity,unit_cost,created_by,updated_by)
     VALUES ($1,$2,$3,$4,CURRENT_DATE+30,5,40,$5,$5)
     ON CONFLICT (company_id,warehouse_id,item_id,batch_no,expiry_date)
     DO UPDATE SET quantity=5,unit_cost=40,updated_at=NOW()
     RETURNING id`,
    [context.companyId, source.rows[0].id, itemId, `P4-EXP-${suffix}`, context.userId],
  );
  await pool.query(
    `INSERT INTO erp_expiry_actions
       (company_id,lot_id,action_type,quantity,promotion_discount_percent,reason,status,created_by)
     VALUES ($1,$2,'promotion',2,15,'P4 near-expiry promotion','posted',$3)`,
    [context.companyId, nearExpiry.rows[0].id, context.userId],
  );

  await pool.query(
    `UPDATE erp_items SET minimum_stock=8,maximum_stock=20,reorder_point=8,
       supplier_lead_time_days=3,preferred_vendor_id=$3
     WHERE id=$1 AND company_id=$2`,
    [itemId, context.companyId, vendorId],
  );
  await pool.query(
    `UPDATE erp_stock_on_hand SET quantity=5,avg_unit_cost=40,last_movement_at=NOW()
     WHERE company_id=$1 AND warehouse_id=$2 AND item_id=$3`,
    [context.companyId, source.rows[0].id, itemId],
  );
  const suggestions = await inventory.getReorderSuggestions(context.companyId, 1000);
  const suggestion = suggestions.find((row) =>
    row.item_id === itemId && row.warehouse_id === source.rows[0].id,
  );
  assert.ok(suggestion);

  const asOf = new Date().toISOString().slice(0,10);
  const valuation = await inventory.getValuationReconciliation(context.companyId, asOf);
  assert.equal(valuation.as_of, asOf);
  assert.equal(valuation.stock_value - valuation.gl_value, valuation.variance);
  assert.ok(Number.isFinite(Number(valuation.variance)));
  });
});
