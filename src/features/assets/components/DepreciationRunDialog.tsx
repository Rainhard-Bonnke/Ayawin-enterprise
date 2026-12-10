import type { UseFormReturn } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { DepreciationRunValues } from "../schemas";

export function DepreciationRunDialog({ open, onOpenChange, form, onSubmit }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: UseFormReturn<DepreciationRunValues>;
  onSubmit: React.FormEventHandler<HTMLFormElement>;
}) {
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogTrigger asChild><Button variant="outline">Post depreciation run</Button></DialogTrigger>
    <DialogContent className="sm:max-w-md">
      <DialogHeader><DialogTitle>Depreciation run</DialogTitle>
        <DialogDescription>Generate the monthly depreciation charge for all active assets in the selected period.</DialogDescription>
      </DialogHeader>
      <form id="depreciation-run-form" className="grid gap-4 py-2" onSubmit={onSubmit}>
        <div className="space-y-1.5"><Label htmlFor="depr-start">Period start</Label>
          <Input id="depr-start" type="date" {...form.register("period_start")} aria-invalid={Boolean(form.formState.errors.period_start)} />
          {form.formState.errors.period_start && <p role="alert" className="text-xs text-destructive">{form.formState.errors.period_start.message}</p>}
        </div>
        <div className="space-y-1.5"><Label htmlFor="depr-end">Period end</Label>
          <Input id="depr-end" type="date" {...form.register("period_end")} aria-invalid={Boolean(form.formState.errors.period_end)} />
          {form.formState.errors.period_end && <p role="alert" className="text-xs text-destructive">{form.formState.errors.period_end.message}</p>}
        </div>
      </form>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button type="submit" form="depreciation-run-form" disabled={form.formState.isSubmitting}>Post run</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
