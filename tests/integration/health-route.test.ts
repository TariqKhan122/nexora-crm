import { describe, expect, it } from "vitest";
import { GET as healthGet } from "@/app/api/health/route";

describe("GET /api/health", () => {
  it("returns ok service metadata", async () => {
    const response = await healthGet();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.status).toBe("ok");
    expect(body.service).toBe("nexora-crm");
    expect(body).not.toHaveProperty("phase");
  });
});
