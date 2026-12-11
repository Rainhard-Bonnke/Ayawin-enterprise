const test = require("node:test");
const assert = require("node:assert/strict");
const { createPayment } = require("../src/services/accountsPayableService");

const paymentInput = {
  companyId: "company-1",
  userId: "user-1",
  vendorId: "supplier-1",
  bankAccountId: "bank-1",
  allocations: [{ bill_id: "bill-1", amount: 25 }],
};

test("cheque payments require a cheque number before an approval request can be created", async () => {
  await assert.rejects(
    createPayment({ ...paymentInput, paymentMethod: "cheque" }),
    /Enter the cheque number/,
  );
});

test("supplier payments reject unsupported payment methods", async () => {
  await assert.rejects(
    createPayment({ ...paymentInput, paymentMethod: "crypto" }),
    /Choose bank transfer or cheque/,
  );
});
