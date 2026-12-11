const test = require("node:test");
const assert = require("node:assert/strict");
const { confirmSalesOrder } = require("../src/services/salesService");

test("sales order confirmation is blocked while a price override request is pending", async () => {
  const statements = [];
  const client = {
    async query(sql) {
      statements.push(sql);
      if (sql.includes("FROM erp_sales_orders")) {
        return {
          rows: [{
            id: "order-1",
            company_id: "company-1",
            status: "draft",
            discount_approval_status: "not_required",
          }],
          rowCount: 1,
        };
      }
      if (sql.includes("FROM erp_approval_requests")) {
        return {
          rows: [{
            id: "request-1",
            company_id: "company-1",
            document_type: "sales.price_override",
            document_id: "order-1",
            requested_by: "maker",
            amount: "100",
            status: "pending",
            current_step: 1,
            steps: [],
            actions: [],
          }],
          rowCount: 1,
        };
      }
      throw new Error(`Unexpected query: ${sql}`);
    },
  };

  const result = await confirmSalesOrder({
    companyId: "company-1",
    userId: "maker",
    orderId: "order-1",
    client,
  });

  assert.equal(result.ok, false);
  assert.equal(result.reason, "price_override_approval_required");
  assert.equal(statements.some((sql) => sql.includes("erp_sales_order_reservations")), false);
});
