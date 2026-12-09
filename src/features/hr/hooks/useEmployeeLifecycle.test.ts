import { describe, expect, it } from "vitest";
import { buildLifecycleRequestedValues } from "@/features/hr/hooks/useEmployeeLifecycle";

const emptyForm = {
  basic_salary: "",
  house_allowance: "",
  transport_allowance: "",
  job_title: "",
  department: "",
  branch_id: "",
  reason: "",
};

describe("buildLifecycleRequestedValues", () => {
  it("converts salary change amounts to numbers and includes supplied allowances", () => {
    expect(
      buildLifecycleRequestedValues("salary_change", {
        ...emptyForm,
        basic_salary: "58000.50",
        house_allowance: "12000",
      }),
    ).toEqual({ basic_salary: 58000.5, house_allowance: 12000 });
  });

  it("trims promotion text and leaves omitted optional pay fields out", () => {
    expect(
      buildLifecycleRequestedValues("promotion", {
        ...emptyForm,
        job_title: "  Regional Lead ",
        department: " Sales ",
        transport_allowance: "2500",
      }),
    ).toEqual({ job_title: "Regional Lead", department: "Sales", transport_allowance: 2500 });
  });

  it("uses a branch identifier for transfers and a trimmed reason for termination", () => {
    expect(
      buildLifecycleRequestedValues("branch_transfer", { ...emptyForm, branch_id: "branch-2" }),
    ).toEqual({ branch_id: "branch-2" });
    expect(
      buildLifecycleRequestedValues("termination", { ...emptyForm, reason: "  End of contract " }),
    ).toEqual({ reason: "End of contract" });
  });

  it("returns an empty values object for probation confirmation", () => {
    expect(buildLifecycleRequestedValues("probation_confirmation", emptyForm)).toEqual({});
  });
});
