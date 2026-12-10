
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useAuth } from "@/lib/auth";
import {
  createFixedAsset,
  createFixedAssetDepreciationRun,
  deleteFixedAsset,
  disposeFixedAsset,
  fetchFixedAssets,
  setFixedAssetStatus,
  type FixedAsset,
  type FixedAssetDisposalInput,
} from "@/lib/api-v1";
import { KES } from "@/lib/format";
import { toast } from "sonner";
import { queryKeys } from "@/lib/queryKeys";
import { EMPTY_ARRAY, useAction, useList } from "@/lib/queryHooks";
import { useUrlSearchParam } from "@/lib/urlSearchState";
import { assetDisposalSchema, assetFormSchema, depreciationRunSchema, type AssetDisposalValues, type AssetFormValues } from "./schemas";
import { AssetRegister } from "./components/AssetRegister";
import { AssetSummaryCards } from "./components/AssetSummaryCards";
import { monthlyDepreciation } from "./calculations";
import { DepreciationRunDialog } from "./components/DepreciationRunDialog";



const emptyForm = {
  asset_code: "",
  name: "",
  category: "General",
  acquisition_date: new Date().toISOString().slice(0, 10),
  acquisition_cost: "",
  residual_value: "0",
  useful_life_months: "60",
  location: "",
  serial_number: "",
  notes: "",
};

export function FixedAssetsPage() {
  const { token } = useAuth();
  const [query, setQuery] = useUrlSearchParam("q");
  const createForm = useForm<AssetFormValues>({ resolver: zodResolver(assetFormSchema), defaultValues: emptyForm });
  const disposalForm = useForm<AssetDisposalValues>({
    resolver: zodResolver(assetDisposalSchema),
    defaultValues: { disposal_date: new Date().toISOString().slice(0, 10), disposal_value: "0.00", disposal_type: "sale", reason: "" },
  });
  const depreciationForm = useForm({
    resolver: zodResolver(depreciationRunSchema),
    defaultValues: {
      period_start: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10),
      period_end: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString().slice(0, 10),
    },
  });
  const [open, setOpen] = useState(false);
  const [depreciationRunOpen, setDepreciationRunOpen] = useState(false);
  const [disposeOpen, setDisposeOpen] = useState(false);
  const [disposingAsset, setDisposingAsset] = useState<FixedAsset | null>(null);
  const saving = createForm.formState.isSubmitting;
  const assetsQuery = useList(
    queryKeys.assets.list(),
    ({ signal }) => fetchFixedAssets(token!, signal),
    { enabled: Boolean(token) },
  );
  const assets = assetsQuery.data ?? EMPTY_ARRAY;
  const loading = assetsQuery.isPending || assetsQuery.isFetching;
  const reload = async () => {
    await assetsQuery.refetch();
  };
  const createAction = useAction({
    mutationFn: (data: Omit<FixedAsset, "id" | "status">) => createFixedAsset(token!, data),
    invalidate: [queryKeys.assets.list()],
  });
  const statusAction = useAction({
    mutationFn: (input: { id: string; status: FixedAsset["status"] }) =>
      setFixedAssetStatus(token!, input.id, input.status),
    invalidate: [queryKeys.assets.list()],
  });
  const deleteAction = useAction({
    mutationFn: (id: string) => deleteFixedAsset(token!, id),
    invalidate: [queryKeys.assets.list()],
  });
  const disposeAction = useAction({
    mutationFn: ({ id, data }: { id: string; data: FixedAssetDisposalInput }) =>
      disposeFixedAsset(token!, id, data),
    invalidate: [queryKeys.assets.list()],
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return assets;
    return assets.filter((asset) =>
      [asset.asset_code, asset.name, asset.category, asset.location, asset.serial_number].some(
        (value) => value?.toLowerCase().includes(q),
      ),
    );
  }, [assets, query]);

  const activeAssets = assets.filter((asset) => asset.status === "active");
  const grossValue = activeAssets.reduce((sum, asset) => sum + Number(asset.acquisition_cost), 0);
  const monthlyCharge = activeAssets.reduce((sum, asset) => sum + monthlyDepreciation(asset), 0);

  const submit = async (formValues: AssetFormValues) => {
    if (!token) return;
    try {
      await createAction.mutateAsync({
        ...formValues,
        acquisition_cost: Number(formValues.acquisition_cost),
        residual_value: Number(formValues.residual_value),
        useful_life_months: Number(formValues.useful_life_months),
      });
      toast.success("Asset added to the register");
      setOpen(false);
      createForm.reset(emptyForm);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to save asset");
    }
  };

  const toggleStatus = async (asset: FixedAsset) => {
    if (!token || asset.status === "active") return;
    try {
      await statusAction.mutateAsync({
        id: asset.id,
        status: "active",
      });
      toast.success("Asset restored to active status");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to update asset");
    }
  };

  const startDisposal = (asset: FixedAsset) => {
    setDisposingAsset(asset);
    disposalForm.reset({
      disposal_date: new Date().toISOString().slice(0, 10),
      disposal_value: (Number(asset.acquisition_cost) * 0.2).toFixed(2),
      disposal_type: "sale",
      reason: "",
    });
    setDisposeOpen(true);
  };

  const submitDisposal = async (values: AssetDisposalValues) => {
    if (!token || !disposingAsset) return;
    try {
      const result = await disposeAction.mutateAsync({
        id: disposingAsset.id,
        data: {
          ...values,
          disposal_value: Number(values.disposal_value),
        },
      });
      toast.success(
        `Asset disposed: ${result.impact.gain_or_loss >= 0 ? "gain" : "loss"} of ${KES(Math.abs(result.impact.gain_or_loss))}`,
      );
      setDisposeOpen(false);
      setDisposingAsset(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to dispose asset");
    }
  };

  const remove = async (asset: FixedAsset) => {
    if (!token || !window.confirm(`Remove ${asset.asset_code} from the register?`)) return;
    try {
      await deleteAction.mutateAsync(asset.id);
      toast.success("Asset removed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to remove asset");
    }
  };

  const createDepreciationRun = async (values: { period_start: string; period_end: string }) => {
    if (!token) return;
    try {
      const result = await createFixedAssetDepreciationRun(token, {
        period_start: values.period_start,
        period_end: values.period_end,
      });
      toast.success(
        `Depreciation run posted for ${result.summary.line_count} active assets totaling ${KES(result.summary.total_depreciation)}.`,
      );
      setDepreciationRunOpen(false);
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to create the depreciation run.");
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Assets"
        description="Keep a register of business assets, useful lives and depreciation."
        actions={
          <div className="flex items-center gap-2">
            <DepreciationRunDialog
              open={depreciationRunOpen}
              onOpenChange={setDepreciationRunOpen}
              form={depreciationForm}
              onSubmit={depreciationForm.handleSubmit(createDepreciationRun)}
            />

            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="mr-2 h-4 w-4" /> Add asset
                </Button>
              </DialogTrigger>
              <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
                <DialogHeader>
                  <DialogTitle>Register an asset</DialogTitle>
                  <DialogDescription>
                    Record the acquisition details used by the asset register.
                  </DialogDescription>
                </DialogHeader>
                <form id="asset-form" className="grid gap-4 sm:grid-cols-2" onSubmit={createForm.handleSubmit(submit)}>
                  {(
                    [
                      ["asset_code", "Asset code", "e.g. AST-001"],
                      ["name", "Asset name", "e.g. Delivery vehicle"],
                      ["category", "Category", "e.g. Vehicles"],
                      ["location", "Location", "Branch or site"],
                      ["serial_number", "Serial number", "Optional"],
                      ["acquisition_date", "Acquisition date", ""],
                      ["acquisition_cost", "Acquisition cost (KES)", "0.00"],
                      ["residual_value", "Residual value (KES)", "0.00"],
                      ["useful_life_months", "Useful life (months)", "60"],
                    ] as const
                  ).map(([field, label, placeholder]) => (
                    <div className="space-y-1.5" key={field}>
                      <Label htmlFor={`asset-${field}`}>{label}</Label>
                      <Input
                        id={`asset-${field}`}
                        {...createForm.register(field)}
                        type={
                          field === "acquisition_date"
                            ? "date"
                            : field === "useful_life_months" ? "number" : "text"
                        }
                        inputMode={field === "acquisition_cost" || field === "residual_value" ? "decimal" : undefined}
                        min={
                          field === "acquisition_cost" || field === "residual_value"
                            ? "0"
                            : field === "useful_life_months"
                              ? "1"
                              : undefined
                        }
                        step={field === "useful_life_months" ? "1" : undefined}
                        required={field !== "location" && field !== "serial_number"}
                        placeholder={placeholder}
                        aria-invalid={Boolean(createForm.formState.errors[field])}
                      />
                      {createForm.formState.errors[field] && <p role="alert" className="text-xs text-destructive">{createForm.formState.errors[field]?.message}</p>}
                    </div>
                  ))}
                </form>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" form="asset-form" disabled={saving}>
                    {saving ? "Saving…" : "Save asset"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        }
      />

      {assetsQuery.isError && (
        <p role="alert" className="text-sm text-destructive">
          {assetsQuery.error.message}{" "}
          <Button variant="ghost" size="sm" onClick={() => void reload()}>
            Retry
          </Button>
        </p>
      )}

      <AssetSummaryCards
        activeCount={activeAssets.length}
        disposedCount={assets.length - activeAssets.length}
        grossValue={KES(grossValue)}
        monthlyCharge={KES(monthlyCharge)}
      />

      <AssetRegister
        assets={filtered}
        loading={loading}
        query={query}
        onSearch={setQuery}
        onDispose={startDisposal}
        onRestore={(asset) => void toggleStatus(asset)}
        onRemove={(asset) => void remove(asset)}
      />

      <Dialog open={disposeOpen} onOpenChange={setDisposeOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Dispose asset</DialogTitle>
            <DialogDescription>
              {disposingAsset
                ? `Record the disposal of ${disposingAsset.asset_code} and calculate the gain or loss against net book value.`
                : "Select an asset to dispose."}
            </DialogDescription>
          </DialogHeader>
          {disposingAsset && (
            <form className="space-y-4" onSubmit={disposalForm.handleSubmit(submitDisposal)}>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="dispose-date">Disposal date</Label>
                  <Input id="dispose-date" type="date" {...disposalForm.register("disposal_date")} aria-invalid={Boolean(disposalForm.formState.errors.disposal_date)} />
                  {disposalForm.formState.errors.disposal_date && <p role="alert" className="text-xs text-destructive">{disposalForm.formState.errors.disposal_date.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dispose-value">Proceeds (KES)</Label>
                  <Input
                    id="dispose-value"
                    type="text"
                    inputMode="decimal"
                    {...disposalForm.register("disposal_value")}
                    aria-invalid={Boolean(disposalForm.formState.errors.disposal_value)}
                  />
                  {disposalForm.formState.errors.disposal_value && <p role="alert" className="text-xs text-destructive">{disposalForm.formState.errors.disposal_value.message}</p>}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dispose-type">Disposal type</Label>
                <select
                  id="dispose-type"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  {...disposalForm.register("disposal_type")}
                >
                  <option value="sale">Sale</option>
                  <option value="scrap">Scrap / write-off</option>
                  <option value="write_off">Write-off</option>
                  <option value="transfer">Transfer</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dispose-reason">Note</Label>
                <Input
                  id="dispose-reason"
                  {...disposalForm.register("reason")}
                  placeholder="Optional disposal note"
                />
                {disposalForm.formState.errors.reason && <p role="alert" className="text-xs text-destructive">{disposalForm.formState.errors.reason.message}</p>}
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDisposeOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={disposalForm.formState.isSubmitting}>
                  Confirm disposal
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
