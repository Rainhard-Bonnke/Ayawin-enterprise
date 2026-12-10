// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BackendCustomer } from "@/lib/api-types";
import { PosCheckoutPanel, type PosCartLine } from "./PosCheckoutPanel";

afterEach(cleanup);

const item: PosCartLine = {
  id: "item-water",
  item_code: "WATER-500",
  name: "Water 500ml",
  standard_cost: 50,
  is_active: true,
  quantity: 2,
  unit_price: 70,
} as PosCartLine;
const customer = { id: "customer-1", name: "Corner Shop" } as BackendCustomer;

function renderPanel(overrides: Partial<Parameters<typeof PosCheckoutPanel>[0]> = {}) {
  const defaults = {
    cart: [item],
    customers: [customer],
    customerId: "",
    paymentMethod: "cash",
    amountReceived: "150",
    subtotal: 140,
    tax: 22.4,
    total: 162.4,
    change: 0,
    taxPreviewLoading: false,
    submitting: false,
    canCheckout: true,
    onCustomerChange: vi.fn(),
    onPaymentMethodChange: vi.fn(),
    onAmountReceivedChange: vi.fn(),
    onQuantityChange: vi.fn(),
    onCheckout: vi.fn(),
  };
  return { ...render(<PosCheckoutPanel {...defaults} {...overrides} />), props: { ...defaults, ...overrides } };
}

describe("PosCheckoutPanel", () => {
  it("delegates customer, payment, quantity, removal, and checkout actions", () => {
    const { props } = renderPanel();

    expect(screen.getByText("Water 500ml")).toBeTruthy();
    expect(screen.getByText(/KES 140/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Customer"), { target: { value: customer.id } });
    fireEvent.change(screen.getByLabelText("Payment method"), { target: { value: "mobile_money" } });
    fireEvent.click(screen.getByRole("button", { name: "Decrease quantity for Water 500ml" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove Water 500ml" }));
    fireEvent.click(screen.getByRole("button", { name: /Complete sale/ }));

    expect(props.onCustomerChange).toHaveBeenCalledWith(customer.id);
    expect(props.onPaymentMethodChange).toHaveBeenCalledWith("mobile_money");
    expect(props.onQuantityChange).toHaveBeenCalledWith(item.id, 1);
    expect(props.onQuantityChange).toHaveBeenCalledWith(item.id, 0);
    expect(props.onCheckout).toHaveBeenCalledTimes(1);
  });

  it("keeps checkout disabled when the user lacks required sales permissions", () => {
    renderPanel({ canCheckout: false });
    const checkout = screen.getByRole("button", { name: "Checkout permission required" });
    expect(checkout.hasAttribute("disabled")).toBe(true);
  });

  it("shows an empty-cart state and keeps checkout disabled", () => {
    renderPanel({ cart: [] as PosCartLine[] });
    expect(screen.getByText("Add products to start a sale.")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Complete sale/ }).hasAttribute("disabled")).toBe(true);
  });
});
