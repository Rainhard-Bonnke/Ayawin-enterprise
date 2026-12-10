export type VatRateVersionInput = {
  hasToken: boolean;
  code: string;
  rate: string;
  effectiveFrom: string;
};

export function validateVatRateVersion({
  hasToken,
  code,
  rate,
  effectiveFrom,
}: VatRateVersionInput): string | null {
  const numericRate = Number(rate);
  if (
    !hasToken ||
    !code ||
    !effectiveFrom ||
    !Number.isFinite(numericRate) ||
    numericRate < 0 ||
    numericRate > 100
  ) {
    return "Enter a VAT rate from 0 to 100 and its effective date.";
  }
  if (code === "VAT0" && numericRate !== 0) {
    return "The zero-rate tax code must remain 0%. Use a standard VAT tax code for another rate.";
  }
  return null;
}
