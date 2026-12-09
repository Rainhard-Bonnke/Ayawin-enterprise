import { describe, expect, it } from "vitest";
import { registryEntries } from "@/config/modules";
import { Route as taxManagementRoute } from "@/routes/_app.tax-management";

describe("module registry navigation", () => {
  it("contains the finance workspaces under one canonical Finance module", () => {
    for (const [route, title] of [
      ["/cash-bank", "Cash & Bank"],
      ["/budget-forecasting", "Budget & Forecasting"],
      ["/tax-management", "Tax Management"],
      ["/expenses-management", "Expenses Management"],
      ["/financial-reporting", "Financial Reporting"],
      ["/fixed-assets", "Fixed Assets"],
    ]) {
      expect(registryEntries.find((entry) => entry.route === route)?.title).toBe(title);
    }
    expect(registryEntries.find((entry) => entry.route === "/fixed-assets")?.moduleId).toBe(
      "finance",
    );
  });

  it("loads the tax dashboard route", () => {
    expect(taxManagementRoute).toBeDefined();
  });
});
