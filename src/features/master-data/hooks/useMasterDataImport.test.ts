import { describe, expect, it } from "vitest";
import { parseMasterDataCsv } from "@/features/master-data/hooks/useMasterDataImport";

describe("parseMasterDataCsv", () => {
  it("handles quoted commas, escaped quotes, and CRLF rows", () => {
    expect(parseMasterDataCsv('item_code,name\r\nA-1,"Soda, Orange"\r\nA-2,"Fizzy ""Cola"""')).toEqual([
      { item_code: "A-1", name: "Soda, Orange" },
      { item_code: "A-2", name: 'Fizzy "Cola"' },
    ]);
  });

  it("returns no records when a header or data row is missing", () => {
    expect(parseMasterDataCsv("")).toEqual([]);
    expect(parseMasterDataCsv("item_code,name")).toEqual([]);
  });
});
