import { v1Api } from "@/lib/api-v1";
import { useAction } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";

type UpdateSupplierResidencyInput = {
  vendorId: string;
} & Parameters<typeof v1Api.tax.updateVendorResidency>[2];

export function useUpdateSupplierResidency(token: string | null) {
  return useAction({
    mutationFn: (input: UpdateSupplierResidencyInput) => {
      if (!token) throw new Error("Authentication is required to update supplier tax residency");
      return v1Api.tax.updateVendorResidency(token, input.vendorId, {
        tax_residency: input.tax_residency,
        evidence_reference: input.evidence_reference,
      });
    },
    invalidate: [queryKeys.payables.snapshot()],
  });
}
