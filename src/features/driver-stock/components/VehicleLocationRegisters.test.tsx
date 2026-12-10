// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { DriverStockRow, FleetLocation } from "@/lib/api-v1";
import { VehicleLocationRegisters } from "./VehicleLocationRegisters";

const location: FleetLocation = {
  id: "vehicle-1",
  code: "VAN-1",
  name: "Westlands delivery van",
  location_type: "vehicle",
  vehicle_registration: "KDA 123A",
  driver_name: "Amina Hassan",
};

const stock: DriverStockRow = {
  warehouse_id: "vehicle-1",
  vehicle_name: location.name,
  vehicle_registration: "KDA 123A",
  item_id: "item-1",
  item_code: "WTR-500",
  item_name: "Still Water 500ml",
  uom_code: "CASE",
  quantity: 12,
};

describe("VehicleLocationRegisters", () => {
  afterEach(cleanup);

  it("shows assigned locations and nonzero vehicle stock", () => {
    render(<VehicleLocationRegisters locations={[location]} vehicleStock={[stock]} loading={false} />);
    expect(screen.getByText("Westlands delivery van")).toBeDefined();
    expect(screen.getByText("Amina Hassan")).toBeDefined();
    expect(screen.getByText("Still Water 500ml")).toBeDefined();
    expect(screen.getByText("12")).toBeDefined();
  });

  it("shows loading and empty states without presenting zero balance rows", () => {
    const { rerender } = render(
      <VehicleLocationRegisters locations={[]} vehicleStock={[{ ...stock, quantity: 0 }]} loading />,
    );
    expect(screen.getByText("Loading stock locations…")).toBeDefined();
    rerender(
      <VehicleLocationRegisters locations={[]} vehicleStock={[{ ...stock, quantity: 0 }]} loading={false} />,
    );
    expect(screen.getByText("No stock locations are assigned to this account.")).toBeDefined();
    expect(screen.getByText("No stock is currently recorded on assigned vehicles.")).toBeDefined();
    expect(screen.queryByText("Still Water 500ml")).toBeNull();
  });
});
