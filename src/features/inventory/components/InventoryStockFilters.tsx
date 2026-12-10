import { SearchBar } from "@/components/SearchBar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { BackendWarehouse } from "@/lib/api-types";

type InventoryStockFiltersProps = {
  query: string;
  category: string;
  warehouse: string;
  sort: string;
  categories: string[];
  warehouses: BackendWarehouse[];
  onQueryChange: (value: string) => void;
  onCategoryChange: (value: string) => void;
  onWarehouseChange: (value: string) => void;
  onSortChange: (value: string) => void;
};

export function InventoryStockFilters({
  query,
  category,
  warehouse,
  sort,
  categories,
  warehouses,
  onQueryChange,
  onCategoryChange,
  onWarehouseChange,
  onSortChange,
}: InventoryStockFiltersProps) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <SearchBar
        value={query}
        onChange={onQueryChange}
        placeholder="Search SKU, barcode or product name..."
      />
      <Select value={category} onValueChange={onCategoryChange}>
        <SelectTrigger className="w-40" aria-label="Filter by category">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All categories</SelectItem>
          {categories.map((value) => (
            <SelectItem key={value} value={value}>{value}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={warehouse} onValueChange={onWarehouseChange}>
        <SelectTrigger className="w-44" aria-label="Filter by warehouse">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All warehouses</SelectItem>
          {warehouses.map((value) => (
            <SelectItem key={value.id} value={value.name}>{value.name}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={sort} onValueChange={onSortChange}>
        <SelectTrigger className="w-40" aria-label="Sort inventory">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="name">Sort by name</SelectItem>
          <SelectItem value="stock">Lowest stock</SelectItem>
          <SelectItem value="expiry">Earliest expiry</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
