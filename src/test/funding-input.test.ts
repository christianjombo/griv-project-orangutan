import { describe, expect, it } from "vitest";
import { displayFundingInput, parseFundingInput } from "@/lib/funding-input";
import { formatMoney } from "@/lib/money";

describe("funding amount input", () => {
  it("groups the typed 100000 amount as 100,000 without changing its value", () => {
    expect(displayFundingInput("100000")).toBe("100,000");
    expect(parseFundingInput("100,000")).toBe("100000");
    expect(formatMoney(Number(parseFundingInput("100,000")), "NGN")).toBe("₦100,000.00");
  });
  it("preserves exact cents and a decimal point while typing", () => {
    expect(displayFundingInput("100000.")).toBe("100,000.");
    expect(parseFundingInput("100,000.25")).toBe("100000.25");
  });
});