import { z } from "zod";

export const leadSourceSchema = z.enum([
  "WEBSITE",
  "REFERRAL",
  "SOCIAL_MEDIA",
  "OTHER",
]);

export const leadStatusSchema = z.enum([
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "CONVERTED",
  "LOST",
]);

export const prioritySchema = z.enum(["LOW", "MEDIUM", "HIGH"]);

export const sortOrderSchema = z.enum(["asc", "desc"]).default("desc");

export const idParamSchema = z
  .string()
  .trim()
  .min(1, "Invalid identifier.")
  .max(64, "Invalid identifier.");

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
  .transform((v) =>
    v === undefined ? undefined : v && v.length > 0 ? v : null
  );

const optionalUrlSchema = z
  .string()
  .trim()
  .max(255, "Website URL is too long.")
  .optional()
  .nullable()
  .transform((v) => {
    if (v === undefined) return undefined;
    if (!v || v.length === 0) return null;
    if (/^https?:\/\//i.test(v)) return v;
    return `https://${v}`;
  })
  .refine(
    (v) => {
      if (v === null || v === undefined) return true;
      try {
        const parsed = new URL(v);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "Enter a valid website URL (e.g. https://company.com)." }
  );

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  search: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  includeArchived: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export const leadSortBySchema = z
  .enum([
    "fullName",
    "email",
    "status",
    "priority",
    "source",
    "createdAt",
    "updatedAt",
  ])
  .default("createdAt");

export const listLeadsQuerySchema = paginationQuerySchema.extend({
  status: leadStatusSchema.optional(),
  source: leadSourceSchema.optional(),
  priority: prioritySchema.optional(),
  ownerId: z
    .string()
    .trim()
    .max(64)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  sortBy: leadSortBySchema,
  sortOrder: sortOrderSchema,
});

export const createLeadSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Lead name must be at least 2 characters.")
    .max(120, "Lead name is too long."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid email address."),
  phone: optionalTrimmedString(40),
  companyName: optionalTrimmedString(120),
  companyId: optionalTrimmedString(64),
  contactId: optionalTrimmedString(64),
  source: leadSourceSchema.default("WEBSITE"),
  status: leadStatusSchema.default("NEW"),
  priority: prioritySchema.default("MEDIUM"),
  notes: optionalTrimmedString(5000),
  assignedToId: optionalTrimmedString(64),
});

export const updateLeadSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Lead name must be at least 2 characters.")
    .max(120, "Lead name is too long.")
    .optional(),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid email address.")
    .optional(),
  phone: optionalTrimmedString(40),
  companyName: optionalTrimmedString(120),
  companyId: optionalTrimmedString(64),
  contactId: optionalTrimmedString(64),
  source: leadSourceSchema.optional(),
  status: leadStatusSchema.optional(),
  priority: prioritySchema.optional(),
  notes: optionalTrimmedString(5000),
  assignedToId: optionalTrimmedString(64),
  archived: z.boolean().optional(),
});

export const companySortBySchema = z
  .enum(["name", "industry", "createdAt", "updatedAt"])
  .default("name");

export const listCompaniesQuerySchema = paginationQuerySchema.extend({
  sortBy: companySortBySchema,
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export const createCompanySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Company name must be at least 2 characters.")
    .max(140, "Company name is too long."),
  website: optionalUrlSchema,
  industry: optionalTrimmedString(100),
});

export const updateCompanySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Company name must be at least 2 characters.")
    .max(140, "Company name is too long.")
    .optional(),
  website: optionalUrlSchema,
  industry: optionalTrimmedString(100),
  archived: z.boolean().optional(),
});

export const contactSortBySchema = z
  .enum(["name", "email", "createdAt", "updatedAt"])
  .default("createdAt");

export const listContactsQuerySchema = paginationQuerySchema.extend({
  companyId: z
    .string()
    .trim()
    .max(64)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  sortBy: contactSortBySchema,
  sortOrder: sortOrderSchema,
});

export const createContactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Contact name must be at least 2 characters.")
    .max(120, "Contact name is too long."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid contact email address."),
  phone: optionalTrimmedString(40),
  companyId: optionalTrimmedString(64),
});

export const updateContactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Contact name must be at least 2 characters.")
    .max(120, "Contact name is too long.")
    .optional(),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid contact email address.")
    .optional(),
  phone: optionalTrimmedString(40),
  companyId: optionalTrimmedString(64),
  archived: z.boolean().optional(),
});

export type ListLeadsQuery = z.infer<typeof listLeadsQuerySchema>;
export type CreateLeadInput = z.infer<typeof createLeadSchema>;
export type UpdateLeadInput = z.infer<typeof updateLeadSchema>;

export type ListCompaniesQuery = z.infer<typeof listCompaniesQuerySchema>;
export type CreateCompanyInput = z.infer<typeof createCompanySchema>;
export type UpdateCompanyInput = z.infer<typeof updateCompanySchema>;

export type ListContactsQuery = z.infer<typeof listContactsQuerySchema>;
export type CreateContactInput = z.infer<typeof createContactSchema>;
export type UpdateContactInput = z.infer<typeof updateContactSchema>;
