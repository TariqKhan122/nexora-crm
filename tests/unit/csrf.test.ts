import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { ForbiddenError } from "@/lib/api/errors";
import { assertSameOrigin } from "@/lib/auth/csrf";

describe("same-origin mutation guard", () => {
  it("accepts a matching Origin or Referer", () => {
    expect(() => assertSameOrigin(new NextRequest("https://crm.example.test/api/leads", {
      method: "POST", headers: { origin: "https://crm.example.test" },
    }))).not.toThrow();
    expect(() => assertSameOrigin(new NextRequest("https://crm.example.test/api/leads", {
      method: "PATCH", headers: { referer: "https://crm.example.test/leads/lead_1" },
    }))).not.toThrow();
  });

  it("rejects foreign, malformed, and scheme-mismatched provenance", () => {
    for (const source of ["https://attacker.example", "https://crm.example.test.attacker.example", "not a url", "http://crm.example.test"]) {
      const request = new NextRequest("https://crm.example.test/api/leads", {
        method: "POST", headers: { origin: source },
      });
      expect(() => assertSameOrigin(request), source).toThrow(ForbiddenError);
    }
  });

  it("allows provenance-free API clients and ignores provenance on safe methods", () => {
    expect(() => assertSameOrigin(new NextRequest("https://crm.example.test/api/leads", { method: "POST" }))).not.toThrow();
    expect(() => assertSameOrigin(new NextRequest("https://crm.example.test/api/leads", {
      method: "GET", headers: { origin: "https://attacker.example" },
    }))).not.toThrow();
  });
});
