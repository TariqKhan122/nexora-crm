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

export const dealStageSchema = z.enum([
  "NEW_OPPORTUNITY",
  "IN_DISCUSSION",
  "PROPOSAL",
  "NEGOTIATION",
  "WON",
  "LOST",
]);

const dealValueSchema = z
  .union([z.string().trim().min(1), z.number()])
  .transform((value) => (typeof value === "string" ? Number(value) : value))
  .refine((value) => Number.isFinite(value), "Enter a valid deal value.")
  .refine((value) => value >= 0, "Deal value cannot be negative.")
  .refine((value) => value <= 9_999_999_999.99, "Deal value is too large.")
  .refine(
    (value) => Math.abs(value * 100 - Math.round(value * 100)) < 0.000001,
    "Deal value can have at most two decimal places."
  );

const calendarDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid YYYY-MM-DD date.")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Enter a valid calendar date.");

export const dealSortBySchema = z
  .enum([
    "title",
    "estimatedValue",
    "expectedCloseDate",
    "stage",
    "createdAt",
    "updatedAt",
  ])
  .default("createdAt");

export const listDealsQuerySchema = paginationQuerySchema.extend({
  stage: dealStageSchema.optional(),
  ownerId: z.string().trim().max(64).optional().transform((v) => (v || undefined)),
  companyId: z.string().trim().max(64).optional().transform((v) => (v || undefined)),
  leadId: z.string().trim().max(64).optional().transform((v) => (v || undefined)),
  expectedCloseFrom: calendarDateSchema.optional(),
  expectedCloseTo: calendarDateSchema.optional(),
  sortBy: dealSortBySchema,
  sortOrder: sortOrderSchema,
});

export const createDealSchema = z.object({
  title: z.string().trim().min(2, "Deal title must be at least 2 characters.").max(160),
  estimatedValue: dealValueSchema,
  expectedCloseDate: calendarDateSchema.nullable().optional(),
  stage: dealStageSchema.default("NEW_OPPORTUNITY"),
  assignedToId: optionalTrimmedString(64),
  leadId: optionalTrimmedString(64),
  companyId: optionalTrimmedString(64),
  contactId: optionalTrimmedString(64),
}).strict();

export const updateDealSchema = z.object({
  title: z.string().trim().min(2, "Deal title must be at least 2 characters.").max(160).optional(),
  estimatedValue: dealValueSchema.optional(),
  expectedCloseDate: calendarDateSchema.nullable().optional(),
  assignedToId: optionalTrimmedString(64),
  leadId: optionalTrimmedString(64),
  companyId: optionalTrimmedString(64),
  contactId: optionalTrimmedString(64),
  archived: z.boolean().optional(),
}).strict();

export const transitionDealStageSchema = z.object({
  stage: dealStageSchema,
}).strict();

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

export const taskStatusSchema = z.enum(["PENDING", "COMPLETED", "CANCELLED"]);
export const activityTypeSchema = z.enum(["NOTE", "CALL", "EMAIL", "MEETING", "STATUS_CHANGE"]);
export const taskSortBySchema = z.enum(["title", "dueDate", "status", "createdAt", "updatedAt"]).default("dueDate");

function atMostOneRelatedRecord(
  value: { leadId?: string | null; contactId?: string | null; dealId?: string | null },
  context: z.RefinementCtx
) {
  const count = [value.leadId, value.contactId, value.dealId].filter(Boolean).length;
  if (count > 1) {
    context.addIssue({ code: "custom", message: "Link a record to only one lead, contact, or deal." });
  }
}

export const listTasksQuerySchema = paginationQuerySchema.extend({
  status: taskStatusSchema.optional(),
  ownerId: z.string().trim().max(64).optional().transform((value) => value || undefined),
  dueFrom: calendarDateSchema.optional(),
  dueTo: calendarDateSchema.optional(),
  bucket: z.enum(["all", "upcoming", "overdue"]).default("all"),
  sortBy: taskSortBySchema,
  sortOrder: sortOrderSchema,
}).superRefine((query, context) => {
  if (query.dueFrom && query.dueTo && query.dueFrom > query.dueTo) {
    context.addIssue({ code: "custom", path: ["dueTo"], message: "Due date range is invalid." });
  }
});

export const createTaskSchema = z.object({
  title: z.string().trim().min(2, "Task title must be at least 2 characters.").max(160),
  description: optionalTrimmedString(5000),
  dueDate: calendarDateSchema,
  assignedToId: optionalTrimmedString(64),
  leadId: optionalTrimmedString(64),
  contactId: optionalTrimmedString(64),
  dealId: optionalTrimmedString(64),
}).strict().superRefine(atMostOneRelatedRecord);

export const updateTaskSchema = z.object({
  title: z.string().trim().min(2, "Task title must be at least 2 characters.").max(160).optional(),
  description: optionalTrimmedString(5000),
  dueDate: calendarDateSchema.optional(),
  assignedToId: optionalTrimmedString(64),
  leadId: optionalTrimmedString(64),
  contactId: optionalTrimmedString(64),
  dealId: optionalTrimmedString(64),
}).strict().superRefine(atMostOneRelatedRecord);

export const updateTaskStatusSchema = z.object({ status: taskStatusSchema }).strict();

export const createActivitySchema = z.object({
  type: activityTypeSchema.default("NOTE"),
  content: z.string().trim().min(1, "Activity content is required.").max(5000),
  leadId: optionalTrimmedString(64),
  contactId: optionalTrimmedString(64),
  dealId: optionalTrimmedString(64),
}).strict().superRefine((value, context) => {
  const related = [value.leadId, value.contactId, value.dealId].filter(Boolean).length;
  if (related !== 1) {
    context.addIssue({ code: "custom", message: "Choose exactly one lead, contact, or deal for this activity." });
  }
});

export const listActivitiesQuerySchema = paginationQuerySchema.extend({
  leadId: z.string().trim().max(64).optional().transform((value) => value || undefined),
  contactId: z.string().trim().max(64).optional().transform((value) => value || undefined),
  dealId: z.string().trim().max(64).optional().transform((value) => value || undefined),
}).superRefine((value, context) => atMostOneRelatedRecord(value, context));
