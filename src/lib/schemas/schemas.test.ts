import { describe, expect, it } from "vitest";
import { loginSchema } from "./auth";
import { bankReconciliationSchema } from "./finance";
import { supplierBillSchema, supplierPaymentSchema } from "./payables";
import { withholdingCategorySchema, withholdingRemittanceSchema } from "./tax";
import { supplierReturnCreditDraftSchema } from "./supplierCreditNotes";
import { commissionPlanSchema, salesTargetSchema } from "./reports";
import {
  invoiceSchema,
  posCheckoutSchema,
  salesOrderSchema,
  salesPromotionSchema,
} from "./sales";
import { hrClaimSchema, hrFutureChangeSchema, hrLeaveRuleSchema, hrProfileChangeSchema, hrRetentionPolicySchema } from "./hrWorkflow";

describe("HR workflow schemas", () => {
  it("rejects impossible claim dates and amounts without cents", () => {
    expect(hrClaimSchema.safeParse({ employee_id: "e1", claim_date: "2026-02-30", description: "Taxi", category: "TRAVEL", currency_code: "KES", total_amount: "12.345" }).success).toBe(false);
  });
  it("accepts valid claim and rejects invalid leave rule percentages", () => {
    expect(hrClaimSchema.safeParse({ employee_id: "e1", claim_date: "2026-11-14", description: "Taxi", category: "TRAVEL", currency_code: "KES", total_amount: "12.30" }).success).toBe(true);
    expect(hrLeaveRuleSchema.safeParse({ leave_type_id: "l1", payroll_deduction_percent: "100.01", minimum_balance_days: "0", effective_from: "2026-11-14", paid_leave_requires_balance: true }).success).toBe(false);
  });
  it("validates HR profile, future change and retention fields", () => {
    expect(hrProfileChangeSchema.safeParse({ employee_id: "e1", field_name: "department", new_value: "Finance" }).success).toBe(true);
    expect(hrFutureChangeSchema.safeParse({ employee_id: "e1", field_name: "invalid", new_value: "x", effective_date: "2026-11-14" }).success).toBe(false);
    expect(hrRetentionPolicySchema.safeParse({ policy_name: "Docs", data_type: "employee_documents", retention_days: "2555", archival_required: true }).success).toBe(true);
  });
});

describe("loginSchema", () => {
  it("accepts and trims a non-empty username", () => {
    expect(loginSchema.parse({ username: "  user@example.test  ", password: "secret" })).toEqual({
      username: "user@example.test",
      password: "secret",
    });
  });

  it("rejects missing credentials", () => {
    expect(loginSchema.safeParse({ username: "", password: "" }).success).toBe(false);
  });
});

describe("bankReconciliationSchema", () => {
  const validStatement = {
    bankAccountId: "bank-1",
    reference: "Statement 2026-10",
    startDate: "2026-10-01",
    endDate: "2026-10-31",
    openingBalance: "1000.00",
    closingBalance: "950.00",
    lines: [
      {
        transaction_date: "2026-10-03",
        reference: "TX-1",
        description: "Supplier payment",
        debit: 50,
        credit: 0,
      },
    ],
  };

  it("accepts a dated statement with non-negative one-sided lines", () => {
    expect(bankReconciliationSchema.safeParse(validStatement).success).toBe(true);
  });

  it("rejects reversed dates and lines with both debit and credit", () => {
    const result = bankReconciliationSchema.safeParse({
      ...validStatement,
      startDate: "2026-11-01",
      endDate: "2026-10-01",
      lines: [{ ...validStatement.lines[0], debit: 10, credit: 10 }],
    });
    expect(result.success).toBe(false);
  });

  it("rejects impossible calendar dates before statement import", () => {
    expect(bankReconciliationSchema.safeParse({
      ...validStatement,
      startDate: "2026-02-30",
    }).success).toBe(false);
  });

  it("rejects statement lines that do not reconcile to the closing balance", () => {
    expect(bankReconciliationSchema.safeParse({
      ...validStatement,
      closingBalance: "1000.00",
    }).success).toBe(false);
  });
});

describe("supplierBillSchema", () => {
  const bill = {
    vendor_id: "supplier-1",
    supplier_invoice_no: "INV-001",
    bill_date: "2026-11-01",
    due_date: "2026-11-30",
    lines: [{ description: "Bottles", quantity: 10, unit_price: 15.5, tax_rate: 16, account_id: "account-1" }],
  };

  it("accepts a valid supplier bill and rejects inverted dates or invalid line amounts", () => {
    expect(supplierBillSchema.safeParse(bill).success).toBe(true);
    expect(supplierBillSchema.safeParse({ ...bill, due_date: "2026-10-31" }).success).toBe(false);
    expect(supplierBillSchema.safeParse({ ...bill, lines: [{ ...bill.lines[0], quantity: 0 }] }).success).toBe(false);
  });
});

describe("supplierPaymentSchema", () => {
  it("requires supplier, bank account, valid date and a positive bill allocation", () => {
    const payment = {
      vendor_id: "supplier-1", bank_account_id: "bank-1", payment_method: "bank", payment_date: "2026-11-01",
      reference_no: "BANK-001", allocations: [{ bill_id: "bill-1", amount: 20.25 }],
    };
    expect(supplierPaymentSchema.safeParse(payment).success).toBe(true);
    expect(supplierPaymentSchema.safeParse({ ...payment, allocations: [{ bill_id: "bill-1", amount: 0 }] }).success).toBe(false);
    expect(supplierPaymentSchema.safeParse({ ...payment, payment_date: "2026-02-30" }).success).toBe(false);
    expect(supplierPaymentSchema.safeParse({ ...payment, payment_method: "cheque", reference_no: "" }).success).toBe(false);
    expect(supplierPaymentSchema.safeParse({ ...payment, payment_method: "cheque" }).success).toBe(true);
  });
});

describe("withholding schemas", () => {
  it("validates category rates, dates, and liability account without inventing statutory rates", () => {
    const category = {
      code: "CONSULT", name: "Consulting", residency: "resident", rate: "5.00000",
      taxable_basis: "net_before_vat", effective_from: "2026-11-01", effective_to: "",
      remittance_working_days: "5", liability_account_id: "wht-payable",
    };
    expect(withholdingCategorySchema.safeParse(category).success).toBe(true);
    expect(withholdingCategorySchema.safeParse({ ...category, rate: "100.00001" }).success).toBe(false);
    expect(withholdingCategorySchema.safeParse({ ...category, effective_to: "2026-10-31" }).success).toBe(false);
  });

  it("requires a date, bank account, reference and selected remittance obligations", () => {
    const remittance = {
      obligation_ids: ["obligation-1"], remittance_date: "2026-11-10",
      payment_reference: "BANK-001", bank_account_id: "bank-1",
    };
    expect(withholdingRemittanceSchema.safeParse(remittance).success).toBe(true);
    expect(withholdingRemittanceSchema.safeParse({ ...remittance, obligation_ids: [] }).success).toBe(false);
    expect(withholdingRemittanceSchema.safeParse({ ...remittance, remittance_date: "2026-02-30" }).success).toBe(false);
  });
});

describe("supplierReturnCreditDraftSchema", () => {
  const validDraft = {
    disposition_id: "return-1", source_bill_line_id: "bill-line-1", credit_note_no: "CN-001",
    credit_date: "2026-11-01", received_date: "2026-11-02", reference_no: "RMA-1",
    returned_quantity: "2.5000", inventory_claim_amount: "100.00", vat_amount: "16.00",
    allocations: [{ bill_id: "bill-2", amount: "116.00" }], refund_amount: "0.00",
    refund_bank_account_id: "", refund_reference_no: "", unapplied_amount: "0.00",
    unapplied_account_id: "", court_dispute_determined_on: "", court_case_reference: "",
  };

  it("accepts exact cent settlement and rejects unbalanced or incomplete dispute evidence", () => {
    expect(supplierReturnCreditDraftSchema.safeParse(validDraft).success).toBe(true);
    expect(supplierReturnCreditDraftSchema.safeParse({ ...validDraft, allocations: [{ bill_id: "bill-2", amount: "115.99" }] }).success).toBe(false);
    expect(supplierReturnCreditDraftSchema.safeParse({ ...validDraft, inventory_claim_amount: "invalid" }).success).toBe(false);
    expect(supplierReturnCreditDraftSchema.safeParse({ ...validDraft, returned_quantity: "2.12345" }).success).toBe(false);
    expect(supplierReturnCreditDraftSchema.safeParse({ ...validDraft, court_case_reference: "COURT-1" }).success).toBe(false);
  });
});

describe("reports management schemas", () => {
  it("requires a positive exact-cent target for a valid period", () => {
    const target = { sales_rep_id: "rep-1", period_start: "2026-11-01", period_end: "2026-11-30", target_amount: "10000.00" };
    expect(salesTargetSchema.safeParse(target).success).toBe(true);
    expect(salesTargetSchema.safeParse({ ...target, target_amount: "10000.001" }).success).toBe(false);
    expect(salesTargetSchema.safeParse({ ...target, period_end: "2026-10-31" }).success).toBe(false);
  });

  it("validates commission plan precision and effective dates", () => {
    const plan = { code: "STANDARD", name: "Standard", rate_percent: "2.5", effective_from: "2026-11-01", effective_to: "" };
    expect(commissionPlanSchema.safeParse(plan).success).toBe(true);
    expect(commissionPlanSchema.safeParse({ ...plan, rate_percent: "100.000001" }).success).toBe(false);
    expect(commissionPlanSchema.safeParse({ ...plan, effective_to: "2026-10-31" }).success).toBe(false);
  });
});

describe("invoiceSchema", () => {
  const validInvoice = {
    customer_id: "customer-1",
    invoice_date: "2026-10-01",
    due_date: "2026-10-31",
    lines: [{ item_id: "item-1", quantity: 2, unit_price: 10 }],
  };

  it("accepts a valid invoice", () => {
    expect(invoiceSchema.safeParse(validInvoice).success).toBe(true);
  });

  it("rejects a due date before invoice date and non-positive quantities", () => {
    const result = invoiceSchema.safeParse({
      ...validInvoice,
      due_date: "2026-09-30",
      lines: [{ ...validInvoice.lines[0], quantity: 0 }],
    });
    expect(result.success).toBe(false);
  });
});

describe("salesOrderSchema", () => {
  it("accepts a valid sales order draft", () => {
    expect(
      salesOrderSchema.safeParse({
        customer_id: "customer-1",
        warehouse_id: "warehouse-1",
        order_date: "2026-10-01",
        required_date: "2026-10-05",
        notes: "Customer call confirmed",
        lines: [{ item_id: "item-1", quantity: 2, unit_price: 150 }],
      }).success,
    ).toBe(true);
  });

  it("rejects missing warehouse or a required date before the order date", () => {
    const result = salesOrderSchema.safeParse({
      customer_id: "customer-1",
      warehouse_id: "",
      order_date: "2026-10-05",
      required_date: "2026-10-03",
      lines: [],
    });
    expect(result.success).toBe(false);
  });

  it("rejects impossible calendar dates", () => {
    expect(salesOrderSchema.safeParse({
      customer_id: "customer-1", warehouse_id: "warehouse-1", order_date: "2026-02-30",
      required_date: "2026-03-02", lines: [{ item_id: "item-1", quantity: 1, unit_price: 10 }],
    }).success).toBe(false);
  });
});

describe("salesPromotionSchema", () => {
  const promotion = {
    code: "NOVEMBER-SAVER",
    name: "November saver",
    type: "percentage",
    value: "10.00",
    effective_from: "2026-11-01",
    effective_to: "",
    usage_limit: "",
    customer_group: "",
  };

  it("accepts valid promotion dates and exact-cent values", () => {
    expect(salesPromotionSchema.safeParse(promotion).success).toBe(true);
  });

  it("rejects malformed amounts and reversed dates", () => {
    expect(
      salesPromotionSchema.safeParse({ ...promotion, type: "amount", value: "10.001" }).success,
    ).toBe(false);
    expect(
      salesPromotionSchema.safeParse({
        ...promotion,
        effective_from: "2026-11-30",
        effective_to: "2026-11-01",
      }).success,
    ).toBe(false);
  });

  it("rejects non-positive usage limits", () => {
    expect(salesPromotionSchema.safeParse({ ...promotion, usage_limit: "0" }).success).toBe(false);
    expect(salesPromotionSchema.safeParse({ ...promotion, usage_limit: "1.5" }).success).toBe(false);
  });
});

describe("posCheckoutSchema", () => {
  it.each(["cash", "card", "mobile_money", "credit"])(
    "accepts the POS payment method %s",
    (payment_method) => {
      expect(
        posCheckoutSchema.safeParse({
          customer_id: "customer-1",
          warehouse_id: "warehouse-1",
          order_date: "2026-10-01",
          required_date: "2026-10-01",
          payment_method,
          amount_received: 25,
          lines: [{ item_id: "item-1", quantity: 1, unit_price: 25 }],
        }).success,
      ).toBe(true);
    },
  );
});
