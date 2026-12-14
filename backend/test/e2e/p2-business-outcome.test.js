const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const { getTestContext, getItemId, pool } = require("./helpers");
const crm = require("../../src/services/crmSalesService");
const sales = require("../../src/services/salesService");
const approval = require("../../src/services/approvalWorkflowService");
const collections = require("../../src/services/arCollectionService");
const creditNotes = require("../../src/services/customerCreditNoteService");
const performance = require("../../src/services/salesPerformanceService");

test("P2 business outcome: lead to quote to order to delivery to invoice to receipt and dunning to return and commission", async () => {
  const context = await getTestContext();
  await pool.runWithTenantContext(context.companyId, async () => {
  const itemId = await getItemId(context.companyId, "COKE-500");
  const runId = crypto.randomUUID().replace(/-/g, "");
  const today = new Date().toISOString().slice(0, 10);
  const overdueDate = await pool.query(`SELECT (CURRENT_DATE - 10)::text AS date`);
  const dueDate = await pool.query(`SELECT (CURRENT_DATE - 2)::text AS date`);

  const lead = await crm.createLead({
    companyId: context.companyId,
    userId: context.userId,
    payload: {
      company_name: `P2 Outcome ${runId.slice(0, 8)}`,
      contact_name: "P2 Customer",
      email: `p2-${runId}@example.test`,
      phone: "254700000000",
      source: "test",
      status: "qualified",
      assigned_to: context.userId,
      estimated_value: 1000,
    },
  });
  const converted = await crm.convertLeadToCustomerAndOpportunity({
    companyId: context.companyId,
    userId: context.userId,
    leadId: lead.id,
    opportunityName: "P2 outcome opportunity",
  });
  await pool.query(
    `UPDATE erp_customers SET credit_limit=1000000000,email=$2 WHERE id=$1 AND company_id=$3`,
    [converted.customer.id, `p2-${runId}@example.test`, context.companyId],
  );

  const quote = await crm.createQuote({
    companyId: context.companyId,
    userId: context.userId,
    payload: {
      customer_id: converted.customer.id,
      opportunity_id: converted.opportunity.id,
      quote_date: today,
      valid_until: today,
      lines: [{ item_id: itemId, quantity: 10, unit_price: 70, discount_percent: 50 }],
    },
  });
  await crm.updateQuoteStatus({
    companyId: context.companyId,
    userId: context.userId,
    quoteId: quote.id,
    status: "sent",
  });
  await crm.acceptQuote({
    companyId: context.companyId,
    userId: context.userId,
    quoteId: quote.id,
  });
  const convertedQuote = await crm.convertQuoteToSalesOrder({
    companyId: context.companyId,
    userId: context.userId,
    quoteId: quote.id,
    warehouseId: context.warehouseId,
    requiredDate: today,
  });
  const order = convertedQuote.salesOrder;

  const salesRepId = context.reviewerId;
  await pool.query(
    `UPDATE erp_sales_orders SET sales_rep_id=$3,updated_by=$2,updated_at=NOW()
     WHERE id=$1 AND company_id=$4`,
    [order.id, context.userId, salesRepId, context.companyId],
  );

  const confirmation = await sales.confirmSalesOrder({
    companyId: context.companyId,
    userId: context.userId,
    orderId: order.id,
  });
  if (confirmation.reason === "discount_approval_required") {
    const salesManagerRole = await pool.query(
      `SELECT id FROM erp_roles WHERE company_id=$1 AND name='Sales Manager' AND is_deleted=FALSE LIMIT 1`,
      [context.companyId],
    );
    if (salesManagerRole.rowCount) {
      await pool.query(
        `UPDATE erp_users SET role_id=$2,updated_at=NOW() WHERE id=$1 AND company_id=$3`,
        [context.reviewerId, salesManagerRole.rows[0].id, context.companyId],
      );
    }
    await sales.approveSalesOrderDiscount({
      companyId: context.companyId,
      userId: context.reviewerId,
      orderId: order.id,
      reason: "P2 approved test discount",
    });
  }
  const finalStatus = await pool.query(
    `SELECT status,discount_approval_status FROM erp_sales_orders WHERE id=$1 AND company_id=$2`,
    [order.id, context.companyId],
  );
  if (finalStatus.rows[0].status === "draft") {
    const finalConfirmation = await sales.confirmSalesOrder({
      companyId: context.companyId,
      userId: context.userId,
      orderId: order.id,
    });
    assert.equal(finalConfirmation.ok, true);
  }

  const orderLine = await pool.query(
    `SELECT id FROM erp_sales_order_lines WHERE company_id=$1 AND sales_order_id=$2 LIMIT 1`,
    [context.companyId, order.id],
  );
  const pickList = await sales.createSalesPickList({
    companyId: context.companyId,
    userId: context.userId,
    salesOrderId: order.id,
  });
  await sales.recordSalesPicks({
    companyId: context.companyId,
    userId: context.userId,
    pickListId: pickList.id,
    lines: [{ pick_list_line_id: pickList.lines[0].id, quantity_picked: 10 }],
  });
  const delivery = await sales.createAndPostDelivery({
    companyId: context.companyId,
    userId: context.userId,
    salesOrderId: order.id,
    warehouseId: context.warehouseId,
    deliveryDate: today,
    pickListId: pickList.id,
    lines: [{ so_line_id: orderLine.rows[0].id, item_id: itemId, quantity: 10 }],
  });
  const deliveryLine = await pool.query(
    `SELECT id FROM erp_delivery_note_lines WHERE company_id=$1 AND delivery_note_id=$2 LIMIT 1`,
    [context.companyId, delivery.delivery_id],
  );
  await sales.recordDeliveryProof({
    companyId: context.companyId,
    userId: context.userId,
    user: { id: context.userId, role_name: "System Administrator" },
    deliveryId: delivery.delivery_id,
    routeCode: `P2-${runId.slice(0, 8)}`,
    customerConfirmed: true,
    recipientName: "P2 Customer",
    signatureUrl: "https://example.test/p2-signature",
    proofNote: "P2 automated proof",
    lines: [{
      delivery_line_id: deliveryLine.rows[0].id,
      delivered_quantity: 10,
      short_quantity: 0,
      damaged_quantity: 0,
      customer_accepted_quantity: 10,
    }],
  });

  const invoice = await sales.createCustomerInvoice({
    companyId: context.companyId,
    userId: context.userId,
    customerId: converted.customer.id,
    salesOrderId: order.id,
    deliveryNoteId: delivery.delivery_id,
    invoiceDate: overdueDate.rows[0].date,
    dueDate: dueDate.rows[0].date,
    lines: [{ item_id: itemId, quantity: 10, unit_price: 35, so_line_id: orderLine.rows[0].id }],
  });
  assert.equal(invoice.ok, true);
  const invoiceRow = await pool.query(
    `SELECT id,invoice_no,total_amount,etims_status FROM erp_customer_invoices
     WHERE company_id=$1 AND sales_order_id=$2`,
    [context.companyId, order.id],
  );
  assert.equal(invoiceRow.rows[0].etims_status, "pending");

  const receipt = await sales.recordCustomerPayment({
    companyId: context.companyId,
    userId: context.userId,
    customerId: converted.customer.id,
    invoiceId: invoiceRow.rows[0].id,
    allocations: [{ invoice_id: invoiceRow.rows[0].id, amount: 200 }],
    amount: 200,
    paymentMethod: "mpesa",
    providerReceiptNo: `P2-MPESA-${runId.slice(0, 12)}`,
    referenceNo: `P2-${runId.slice(0, 12)}`,
    idempotencyKey: `p2-mpesa-${runId}`,
  });
  assert.equal(receipt.ok, true);

  const dunning = await collections.queueDunningReminders({
    companyId: context.companyId,
    userId: context.userId,
    asOfDate: today,
  });
  assert.ok(dunning.reminders.some((row) => row.invoice_id === invoiceRow.rows[0].id));

  const stockBeforeReturn = await pool.query(
    `SELECT quantity FROM erp_stock_on_hand WHERE company_id=$1 AND warehouse_id=$2 AND item_id=$3`,
    [context.companyId, context.warehouseId, itemId],
  );
  const returnOptions = await creditNotes.getReturnOptions(context.companyId, invoiceRow.rows[0].id);
  const returnedLine = returnOptions.lines[0];
  const creditDraft = await creditNotes.createDraft({
    companyId: context.companyId,
    user: { id: context.userId },
    invoiceId: invoiceRow.rows[0].id,
    creditDate: today,
    reason: "P2 automated outcome return",
    lines: [{
      invoice_line_id: returnedLine.invoice_line_id,
      delivery_note_line_id: returnedLine.delivery_note_line_id,
      source_layer_id: returnedLine.source_layer_id,
      batch_no: returnedLine.batch_no,
      expiry_date: returnedLine.expiry_date,
      quantity: 2,
      condition: "good",
    }],
  });
  const creditPost = await creditNotes.postCreditNote({
    companyId: context.companyId,
    noteId: creditDraft.id,
    user: { id: context.reviewerId },
  });
  if (creditPost.status === "pending_approval") {
    const request = await approval.getApprovalRequestForDocument({
      companyId: context.companyId,
      documentType: "sales.return_authorisation",
      documentId: String(creditDraft.id),
    });
    await approval.applyApprovalActionById(
      request.id,
      "approve",
      { id: context.userId, role: "Sales Manager" },
      { companyId: context.companyId, comment: "P2 outcome credit approval" },
    );
    await creditNotes.postCreditNote({
      companyId: context.companyId,
      noteId: creditDraft.id,
      user: { id: context.reviewerId },
    });
  }

  const stockAfterReturn = await pool.query(
    `SELECT quantity FROM erp_stock_on_hand WHERE company_id=$1 AND warehouse_id=$2 AND item_id=$3`,
    [context.companyId, context.warehouseId, itemId],
  );
  assert.equal(
    Number(stockAfterReturn.rows[0].quantity),
    Number(stockBeforeReturn.rows[0].quantity) + 2,
  );

  await performance.saveSalesTarget({
    companyId: context.companyId,
    userId: context.userId,
    salesRepId,
    periodStart: today,
    periodEnd: today,
    targetAmount: 500,
  });
  await pool.query(
    `UPDATE erp_sales_commission_plans SET is_deleted=TRUE,updated_at=NOW()
     WHERE company_id=$1 AND is_deleted=FALSE
       AND effective_from <= $2::date
       AND (effective_to IS NULL OR effective_to >= $2::date)`,
    [context.companyId, today],
  );
  await performance.createCommissionPlan({
    companyId: context.companyId,
    userId: context.userId,
    code: `P2-${runId.slice(0, 10)}`.toUpperCase(),
    name: "P2 outcome commission",
    ratePercent: 5,
    effectiveFrom: today,
    effectiveTo: today,
  });
  const targetRows = await performance.getSalesPerformance({
    companyId: context.companyId,
    periodStart: today,
    periodEnd: today,
    salesRepId,
  });
  assert.equal(targetRows.length, 1);
  assert.ok(Number(targetRows[0].credit_note_count) >= 1);
  });
});
