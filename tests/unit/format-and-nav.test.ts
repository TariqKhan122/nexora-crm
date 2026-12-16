import { describe, expect, it } from "vitest";
import { formatCurrency, formatDate, formatDecimalInput, getInitials } from "@/lib/utils/format";
import { filterNavGroupsByRole } from "@/lib/constants/navigation";

describe("format utilities", () => {
  it("formats USD currency without decimals and handles non-finite inputs", () => {
    expect(formatCurrency(12500)).toBe("$12,500");
    expect(formatCurrency(0)).toBe("$0");
    expect(formatCurrency(Number.NaN)).toBe("$0");
  });

  it("prepares numeric and Prisma Decimal string values for deal edit inputs", () => {
    expect(formatDecimalInput(12500)).toBe("12500.00");
    expect(formatDecimalInput("12500.40")).toBe("12500.40");
    expect(formatDecimalInput(0)).toBe("0.00");
    expect(formatDecimalInput("0.00")).toBe("0.00");
    expect(formatCurrency("12500.40")).toBe("$12,500");
  });

  it("formats valid dates and returns em dash for missing or invalid dates", () => {
    expect(formatDate(null)).toBe("—");
    expect(formatDate(undefined)).toBe("—");
    expect(formatDate("not-a-date")).toBe("—");
    expect(formatDate("2026-12-15T00:00:00.000Z")).toContain("2026");
  });

  it("derives clean user initials", () => {
    expect(getInitials("Alex Mercer")).toBe("AM");
    expect(getInitials("Jordan")).toBe("JO");
    expect(getInitials("")).toBe("NX");
  });
});

describe("navigation role filtering", () => {
  it("returns all core CRM navigation groups for ADMIN and SALES_REP", () => {
    const adminGroups = filterNavGroupsByRole("ADMIN");
    const repGroups = filterNavGroupsByRole("SALES_REP");

    expect(adminGroups.flatMap((g) => g.items).map((i) => i.href)).toContain(
      "/dashboard"
    );
    expect(repGroups.flatMap((g) => g.items).map((i) => i.href)).toContain(
      "/leads"
    );
    expect(repGroups.flatMap((g) => g.items).map((i) => i.href)).toContain(
      "/ai-assistant"
    );
  });
});
