import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createCompanySchema,
  createContactSchema,
  createLeadSchema,
  listLeadsQuerySchema,
  updateCompanySchema,
  updateContactSchema,
  updateLeadSchema,
} from "@/lib/validations/crm";
import type { AuthenticatedUser } from "@/lib/permissions/rbac";
import { ConflictError, ForbiddenError, NotFoundError } from "@/lib/api/errors";

const {
  mockLeadRepo,
  mockCompanyRepo,
  mockContactRepo,
  mockUserRepo,
} = vi.hoisted(() => ({
  mockLeadRepo: {
    list: vi.fn(),
    findRawById: vi.fn(),
    findDetailById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    countDependencies: vi.fn(),
    deleteById: vi.fn(),
  },
  mockCompanyRepo: {
    list: vi.fn(),
    findByIdForActor: vi.fn(),
    existsById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    countDependencies: vi.fn(),
    deleteById: vi.fn(),
  },
  mockContactRepo: {
    list: vi.fn(),
    findByIdForActor: vi.fn(),
    existsById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    countDependencies: vi.fn(),
    deleteById: vi.fn(),
  },
  mockUserRepo: {
    findSafeById: vi.fn(),
  },
}));

vi.mock("@/repositories/lead.repo", () => ({
  leadRepository: mockLeadRepo,
}));

vi.mock("@/repositories/company.repo", () => ({
  companyRepository: mockCompanyRepo,
}));

vi.mock("@/repositories/contact.repo", () => ({
  contactRepository: mockContactRepo,
}));

vi.mock("@/repositories/user.repo", () => ({
  userRepository: mockUserRepo,
}));

import { leadService } from "@/services/lead.service";
import { companyService } from "@/services/company.service";
import { contactService } from "@/services/contact.service";

const adminUser: AuthenticatedUser = {
  id: "admin_1",
  name: "Alex Mercer",
  email: "admin@nexoracrm.dev",
  role: "ADMIN",
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const repOne: AuthenticatedUser = {
  id: "rep_1",
  name: "Maya Lin",
  email: "maya@nexoracrm.dev",
  role: "SALES_REP",
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe("CRM Zod validations", () => {
  it("normalizes lead emails and validates required fields", () => {
    const parsed = createLeadSchema.parse({
      fullName: "  Elena Vance ",
      email: "  ELENA@Northstar.COM ",
      source: "WEBSITE",
    });
    expect(parsed.fullName).toBe("Elena Vance");
    expect(parsed.email).toBe("elena@northstar.com");
    expect(parsed.status).toBe("NEW");
    expect(parsed.priority).toBe("MEDIUM");

    expect(() =>
      createLeadSchema.parse({ fullName: "A", email: "bad-email" })
    ).toThrow();
  });

  it("validates company URLs and contact emails", () => {
    const company = createCompanySchema.parse({
      name: "Acme Cloud",
      website: "acme.example.com",
    });
    expect(company.website).toBe("https://acme.example.com");

    expect(() =>
      createCompanySchema.parse({ name: "Acme", website: "http://exa mple.com" })
    ).toThrow();

    expect(() =>
      createContactSchema.parse({ name: "Sam", email: "not-an-email" })
    ).toThrow();
  });

  it("enforces sortable field allowlist and pagination bounds", () => {
    expect(() =>
      listLeadsQuerySchema.parse({ sortBy: "passwordHash" })
    ).toThrow();
    expect(() =>
      listLeadsQuerySchema.parse({ page: "0" })
    ).toThrow();

    const valid = listLeadsQuerySchema.parse({
      page: "2",
      pageSize: "25",
      sortBy: "fullName",
      sortOrder: "asc",
    });
    expect(valid.page).toBe(2);
    expect(valid.pageSize).toBe(25);
    expect(valid.sortBy).toBe("fullName");
  });

  it("preserves omitted optional fields while allowing explicit clearing", () => {
    expect(updateLeadSchema.parse({ priority: "HIGH" })).toEqual({ priority: "HIGH" });
    expect(updateLeadSchema.parse({ phone: null })).toEqual({ phone: null });
    expect(updateCompanySchema.parse({ name: "Acme Cloud" })).toEqual({ name: "Acme Cloud" });
    expect(updateContactSchema.parse({ name: "Sam Rivera" })).toEqual({ name: "Sam Rivera" });
  });
});

describe("CRM service RBAC and dependency rules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("prevents sales reps from assigning leads to other users or filtering by other owners", async () => {
    await expect(
      leadService.createLead(repOne, {
        fullName: "Jordan Test",
        email: "jordan@test.dev",
        assignedToId: "rep_2",
      })
    ).rejects.toThrow(ForbiddenError);

    await expect(
      leadService.listLeads(repOne, { ownerId: "rep_2" })
    ).rejects.toThrow(ForbiddenError);
  });

  it("forces sales rep created leads to be owned by themselves", async () => {
    mockLeadRepo.create.mockResolvedValue({ id: "lead_1" });
    await leadService.createLead(repOne, {
      fullName: "Jordan Test",
      email: "jordan@test.dev",
    });
    expect(mockLeadRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ assignedToId: "rep_1" })
    );
  });

  it("blocks sales reps from accessing or mutating another rep's lead", async () => {
    mockLeadRepo.findRawById.mockResolvedValue({
      id: "lead_other",
      assignedToId: "rep_2",
      archivedAt: null,
    });

    await expect(
      leadService.getLeadById(repOne, "lead_other")
    ).rejects.toThrow(ForbiddenError);

    await expect(
      leadService.updateLead(repOne, "lead_other", { status: "CONTACTED" })
    ).rejects.toThrow(ForbiddenError);
  });

  it("prevents destructive deletion of leads, companies, and contacts with dependent records", async () => {
    mockLeadRepo.findRawById.mockResolvedValue({
      id: "lead_1",
      assignedToId: "rep_1",
      archivedAt: null,
    });
    mockLeadRepo.countDependencies.mockResolvedValue({ deals: 1, tasks: 0, total: 1 });
    await expect(leadService.deleteLead(adminUser, "lead_1")).rejects.toThrow(
      ConflictError
    );

    mockCompanyRepo.existsById.mockResolvedValue({
      id: "comp_1",
      name: "Northstar",
      archivedAt: null,
    });
    mockCompanyRepo.countDependencies.mockResolvedValue({
      contacts: 2,
      leads: 1,
      deals: 0,
      total: 3,
    });
    await expect(
      companyService.deleteCompany(adminUser, "comp_1")
    ).rejects.toThrow(ConflictError);

    mockContactRepo.existsById.mockResolvedValue({
      id: "cont_1",
      name: "Elena",
      companyId: "comp_1",
      archivedAt: null,
    });
    mockContactRepo.countDependencies.mockResolvedValue({
      leads: 1,
      deals: 0,
      tasks: 0,
      activities: 0,
      total: 1,
    });
    await expect(
      contactService.deleteContact(adminUser, "cont_1")
    ).rejects.toThrow(ConflictError);
  });

  it("validates referenced company exists when creating a contact", async () => {
    mockCompanyRepo.findByIdForActor.mockResolvedValue(null);
    mockCompanyRepo.existsById.mockResolvedValue(null);

    await expect(
      contactService.createContact(adminUser, {
        name: "Test Contact",
        email: "contact@test.dev",
        companyId: "missing_company",
      })
    ).rejects.toThrow(NotFoundError);
  });
});
