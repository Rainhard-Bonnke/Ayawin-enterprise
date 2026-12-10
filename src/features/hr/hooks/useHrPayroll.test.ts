import { describe, expect, it } from "vitest";
import { mapPayrollRuns } from "@/features/hr/hooks/useHrPayroll";

describe("mapPayrollRuns", () => {
  it("normalizes payroll run values returned by the API", () => {
    expect(
      mapPayrollRuns([
        { id: 12, payroll_month: "2026-10", status: "draft", employee_count: "4", total_gross: "1200.50", total_net: "900" },
      ]),
    ).toEqual([
      { id: "12", payroll_month: "2026-10", status: "draft", employee_count: 4, total_gross: 1200.5, total_net: 900 },
    ]);
  });
});
