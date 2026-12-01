/** Display formatting only; amounts remain major-unit decimal strings. */
export function parseFundingInput(input: string): string {
  const clean = input.replace(/[^\d.]/g, "");
  const [whole = "", ...fraction] = clean.split(".");
  const normalized = whole.replace(/^0+(?=\d)/, "");
  return fraction.length ? `${normalized || "0"}.${fraction.join("").slice(0, 2)}` : normalized;
}

export function displayFundingInput(value: string): string {
  if (!value) return "";
  const [whole = "", fraction] = value.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return fraction === undefined ? grouped : `${grouped}.${fraction}`;
}