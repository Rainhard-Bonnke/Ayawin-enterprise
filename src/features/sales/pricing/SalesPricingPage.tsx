import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/lib/auth";
import { v1Api } from "@/lib/api-v1";
import { useAction, useList } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";
import {
  salesPromotionSchema,
  type SalesPromotionFormValues,
} from "@/lib/schemas/sales";
import { toast } from "sonner";
import { useState } from "react";

const initialValues: SalesPromotionFormValues = {
  code: "",
  name: "",
  type: "percentage",
  value: "",
  effective_from: "",
  effective_to: "",
  usage_limit: "",
  customer_group: "",
};

export function SalesPricingPage() {
  const { token } = useAuth();
  const promotionQuery = useList(
    queryKeys.sales.promotions(),
    ({ signal }) => v1Api.promotions.list(token!, signal),
    { enabled: Boolean(token) },
  );
  const createPromotionAction = useAction({
    mutationFn: (body: Record<string, unknown>) => v1Api.promotions.create(token!, body),
    invalidate: [queryKeys.sales.promotions()],
  });
  const priceListQuery = useList(
    ["sales","price-lists"],
    ({ signal }) => v1Api.priceLists.list(token!, signal),
    { enabled: Boolean(token) },
  );
  const [priceListDraft, setPriceListDraft] = useState({
    code: "",
    name: "",
    effective_from: new Date().toISOString().slice(0,10),
    effective_to: "",
  });
  const createPriceListAction = useAction({
    mutationFn: (body: Record<string, unknown>) => v1Api.priceLists.create(token!, body),
    invalidate: [["sales","price-lists"]],
  });
  const form = useForm<SalesPromotionFormValues>({
    resolver: zodResolver(salesPromotionSchema),
    defaultValues: initialValues,
  });

  const submit = form.handleSubmit(async (values) => {
    try {
      await createPromotionAction.mutateAsync({
        ...values,
        value: Number(values.value),
        effective_to: values.effective_to || null,
        usage_limit: values.usage_limit ? Number(values.usage_limit) : null,
        customer_group: values.customer_group || null,
        status: "pending",
      });
      form.reset(initialValues);
      toast.success("Promotion submitted for approval");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save promotion");
    }
  });

  const promotions = promotionQuery.data ?? [];
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle>Price lists</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 md:grid-cols-4">
            <div><Label htmlFor="price-list-code">Code</Label><Input id="price-list-code" value={priceListDraft.code}
              onChange={(event)=>setPriceListDraft({...priceListDraft,code:event.target.value})}/></div>
            <div><Label htmlFor="price-list-name">Name</Label><Input id="price-list-name" value={priceListDraft.name}
              onChange={(event)=>setPriceListDraft({...priceListDraft,name:event.target.value})}/></div>
            <div><Label htmlFor="price-list-from">Effective from</Label><Input id="price-list-from" type="date" value={priceListDraft.effective_from}
              onChange={(event)=>setPriceListDraft({...priceListDraft,effective_from:event.target.value})}/></div>
            <div><Label htmlFor="price-list-to">Effective to</Label><Input id="price-list-to" type="date" value={priceListDraft.effective_to}
              onChange={(event)=>setPriceListDraft({...priceListDraft,effective_to:event.target.value})}/></div>
          </div>
          <Button type="button" disabled={!priceListDraft.code || !priceListDraft.name}
            onClick={async()=>{try{await createPriceListAction.mutateAsync({...priceListDraft,effective_to:priceListDraft.effective_to||null});setPriceListDraft({code:"",name:"",effective_from:new Date().toISOString().slice(0,10),effective_to:""});toast.success("Price list version saved")}catch(error){toast.error(error instanceof Error?error.message:"Unable to save price list")}}}>Save price list</Button>
          <div className="space-y-2">
            {(priceListQuery.data ?? []).map((row)=>(
              <div key={String(row.id)} className="flex justify-between rounded border p-3 text-sm">
                <span>{String(row.code)} · {String(row.name)} · v{String(row.version || 1)}</span>
                <span className="text-muted-foreground">{String(row.effective_from)} to {String(row.effective_to||"open")} · {String(row.item_count||0)} items</span>
              </div>
            ))}
            {!priceListQuery.isPending && (priceListQuery.data ?? []).length===0 && <p className="text-sm text-muted-foreground">No price lists.</p>}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Promotion engine</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="grid gap-3 md:grid-cols-3" onSubmit={(event) => void submit(event)}>
            <div>
              <Label htmlFor="promotion-code">Code</Label>
              <Input id="promotion-code" {...form.register("code")} />
              {form.formState.errors.code && (
                <p role="alert" className="text-sm text-destructive">
                  {form.formState.errors.code.message}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="promotion-name">Name</Label>
              <Input id="promotion-name" {...form.register("name")} />
              {form.formState.errors.name && (
                <p role="alert" className="text-sm text-destructive">
                  {form.formState.errors.name.message}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="promotion-type">Type</Label>
              <select
                id="promotion-type"
                className="h-10 w-full rounded-md border px-3 text-sm"
                {...form.register("type")}
              >
                <option value="percentage">Percentage</option>
                <option value="amount">Amount</option>
                <option value="buy_x_get_y">Buy X get Y</option>
                <option value="bundle">Bundle</option>
                <option value="volume_tier">Volume tier</option>
              </select>
            </div>
            <div>
              <Label htmlFor="promotion-value">Value</Label>
              <Input id="promotion-value" inputMode="decimal" {...form.register("value")} />
              {form.formState.errors.value && (
                <p role="alert" className="text-sm text-destructive">
                  {form.formState.errors.value.message}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="promotion-from">Effective from</Label>
              <Input id="promotion-from" type="date" {...form.register("effective_from")} />
              {form.formState.errors.effective_from && (
                <p role="alert" className="text-sm text-destructive">
                  {form.formState.errors.effective_from.message}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="promotion-to">Effective to</Label>
              <Input id="promotion-to" type="date" {...form.register("effective_to")} />
              {form.formState.errors.effective_to && (
                <p role="alert" className="text-sm text-destructive">
                  {form.formState.errors.effective_to.message}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="promotion-limit">Usage limit</Label>
              <Input id="promotion-limit" inputMode="numeric" {...form.register("usage_limit")} />
              {form.formState.errors.usage_limit && (
                <p role="alert" className="text-sm text-destructive">
                  {form.formState.errors.usage_limit.message}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="promotion-group">Customer group</Label>
              <Input id="promotion-group" {...form.register("customer_group")} />
            </div>
            <div className="flex items-end">
              <Button
                type="submit"
                disabled={!token || form.formState.isSubmitting || createPromotionAction.isPending}
              >
                {createPromotionAction.isPending ? "Submitting…" : "Create promotion"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Promotions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {promotionQuery.isPending && <p role="status">Loading promotions…</p>}
          {promotionQuery.isError && (
            <div role="alert" className="space-y-2">
              <p>Unable to load promotions. {promotionQuery.error.message}</p>
              <Button
                type="button"
                variant="outline"
                onClick={() => void promotionQuery.refetch()}
              >
                Retry
              </Button>
            </div>
          )}
          {promotions.map((row) => (
            <div
              key={String(row.id)}
              className="flex items-center justify-between rounded border p-3"
            >
              <div>
                <div className="font-medium">
                  {String(row.code)} · {String(row.name)}
                </div>
                <div className="text-xs text-muted-foreground">
                  {String(row.type)} · {String(row.effective_from)} to{" "}
                  {String(row.effective_to || "open")}
                </div>
              </div>
              <StatusBadge status={String(row.status)} />
              {String(row.status) === "pending" && (
                <Button type="button" size="sm" variant="outline" className="ml-2"
                  onClick={async()=>{try{await v1Api.promotions.approve(token!,String(row.id));await promotionQuery.refetch();toast.success("Promotion approved")}catch(error){toast.error(error instanceof Error?error.message:"Unable to approve promotion")}}}>Approve</Button>
              )}
            </div>
          ))}
          {!promotionQuery.isPending && !promotionQuery.isError && promotions.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">No promotions.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
