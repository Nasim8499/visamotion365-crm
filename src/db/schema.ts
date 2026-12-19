import {
  pgTable,
  uuid,
  text,
  timestamp,
  boolean,
  integer,
  numeric,
  date,
  jsonb,
  index,
} from "drizzle-orm/pg-core";

const ts = (name: string) => timestamp(name, { withTimezone: true });

export const roles = pgTable("roles", {
  key: text("key").primaryKey(),
  label: text("label").notNull(),
  description: text("description"),
  permissions: jsonb("permissions").$type<string[]>().notNull().default([]),
});

export const clients = pgTable(
  "clients",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: text("code").notNull().unique(),
    name: text("name").notNull(),
    email: text("email"),
    phone: text("phone"),
    company: text("company"),
    address: text("address"),
    notes: text("notes"),
    createdBy: uuid("created_by"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("clients_name_idx").on(t.name), index("clients_email_idx").on(t.email)],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    name: text("name").notNull(),
    phone: text("phone"),
    role: text("role")
      .notNull()
      .references(() => roles.key),
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
    active: boolean("active").notNull().default(true),
    lastLoginAt: ts("last_login_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("users_role_idx").on(t.role), index("users_client_idx").on(t.clientId)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: ts("expires_at").notNull(),
    userAgent: text("user_agent"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const countries = pgTable("countries", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  flag: text("flag").notNull(),
  overview: text("overview"),
  notes: text("notes"),
  officialLinks: jsonb("official_links").$type<{ label: string; url: string }[]>().notNull().default([]),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const visaCategories = pgTable(
  "visa_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    countryId: uuid("country_id")
      .notNull()
      .references(() => countries.id, { onDelete: "cascade" }),
    purpose: text("purpose").notNull(),
    name: text("name").notNull(),
    eligibility: text("eligibility"),
    processingTime: text("processing_time"),
    govFee: numeric("gov_fee", { precision: 12, scale: 2 }),
    agencyFee: numeric("agency_fee", { precision: 12, scale: 2 }),
    currency: text("currency").notNull().default("USD"),
    officialUrl: text("official_url"),
    notes: text("notes"),
    active: boolean("active").notNull().default(true),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("visa_cat_country_idx").on(t.countryId)],
);

export const documentRequirements = pgTable(
  "document_requirements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    visaCategoryId: uuid("visa_category_id")
      .notNull()
      .references(() => visaCategories.id, { onDelete: "cascade" }),
    category: text("category").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    required: boolean("required").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("doc_req_cat_idx").on(t.visaCategoryId)],
);

export const applicants = pgTable(
  "applicants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: text("code").notNull().unique(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    photoPath: text("photo_path"),
    nationality: text("nationality"),
    dob: date("dob", { mode: "string" }),
    gender: text("gender"),
    passportNumber: text("passport_number"),
    passportIssueDate: date("passport_issue_date", { mode: "string" }),
    passportExpiryDate: date("passport_expiry_date", { mode: "string" }),
    nidNumber: text("nid_number"),
    phone: text("phone"),
    email: text("email"),
    currentAddress: text("current_address"),
    permanentAddress: text("permanent_address"),
    emergencyContact: text("emergency_contact"),
    familyInfo: text("family_info"),
    travelHistory: text("travel_history"),
    visaHistory: text("visa_history"),
    assignedAgentId: uuid("assigned_agent_id").references(() => users.id, { onDelete: "set null" }),
    createdBy: uuid("created_by"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("applicants_client_idx").on(t.clientId),
    index("applicants_name_idx").on(t.fullName),
    index("applicants_passport_idx").on(t.passportNumber),
    index("applicants_phone_idx").on(t.phone),
  ],
);

export const applications = pgTable(
  "applications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: text("code").notNull().unique(),
    applicantId: uuid("applicant_id")
      .notNull()
      .references(() => applicants.id, { onDelete: "cascade" }),
    countryId: uuid("country_id")
      .notNull()
      .references(() => countries.id),
    visaCategoryId: uuid("visa_category_id")
      .notNull()
      .references(() => visaCategories.id),
    status: text("status").notNull().default("new_lead"),
    outcome: text("outcome"),
    referenceNumber: text("reference_number"),
    assignedToId: uuid("assigned_to_id").references(() => users.id, { onDelete: "set null" }),
    govFee: numeric("gov_fee", { precision: 12, scale: 2 }),
    agencyFee: numeric("agency_fee", { precision: 12, scale: 2 }),
    currency: text("currency").notNull().default("USD"),
    notes: text("notes"),
    submittedAt: ts("submitted_at"),
    decisionAt: ts("decision_at"),
    createdBy: uuid("created_by"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("applications_applicant_idx").on(t.applicantId),
    index("applications_country_idx").on(t.countryId),
    index("applications_status_idx").on(t.status),
    index("applications_assigned_idx").on(t.assignedToId),
  ],
);

export const applicationStatusHistory = pgTable(
  "application_status_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    fromStatus: text("from_status"),
    toStatus: text("to_status").notNull(),
    note: text("note"),
    evidence: text("evidence"),
    outcome: text("outcome"),
    changedBy: uuid("changed_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("status_hist_app_idx").on(t.applicationId)],
);

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    applicantId: uuid("applicant_id")
      .notNull()
      .references(() => applicants.id, { onDelete: "cascade" }),
    applicationId: uuid("application_id").references(() => applications.id, { onDelete: "cascade" }),
    requirementId: uuid("requirement_id").references(() => documentRequirements.id, { onDelete: "set null" }),
    groupId: uuid("group_id").notNull(),
    version: integer("version").notNull().default(1),
    isLatest: boolean("is_latest").notNull().default(true),
    category: text("category").notNull(),
    title: text("title").notNull(),
    status: text("status").notNull().default("uploaded"),
    expiryDate: date("expiry_date", { mode: "string" }),
    fileName: text("file_name").notNull(),
    storagePath: text("storage_path").notNull(),
    mimeType: text("mime_type").notNull(),
    size: integer("size").notNull().default(0),
    uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
    reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    reviewNote: text("review_note"),
    reviewedAt: ts("reviewed_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("documents_applicant_idx").on(t.applicantId),
    index("documents_application_idx").on(t.applicationId),
    index("documents_group_idx").on(t.groupId),
    index("documents_expiry_idx").on(t.expiryDate),
  ],
);

export const appointments = pgTable(
  "appointments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    applicantId: uuid("applicant_id")
      .notNull()
      .references(() => applicants.id, { onDelete: "cascade" }),
    applicationId: uuid("application_id").references(() => applications.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    type: text("type").notNull().default("consultation"),
    location: text("location"),
    scheduledAt: ts("scheduled_at").notNull(),
    staffId: uuid("staff_id").references(() => users.id, { onDelete: "set null" }),
    status: text("status").notNull().default("scheduled"),
    notes: text("notes"),
    createdBy: uuid("created_by"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("appointments_when_idx").on(t.scheduledAt), index("appointments_applicant_idx").on(t.applicantId)],
);

export const staffAssignments = pgTable(
  "staff_assignments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    staffId: uuid("staff_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    assignedBy: uuid("assigned_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("staff_assign_app_idx").on(t.applicationId), index("staff_assign_staff_idx").on(t.staffId)],
);

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    dueDate: date("due_date", { mode: "string" }),
    status: text("status").notNull().default("pending"),
    assignedToId: uuid("assigned_to_id").references(() => users.id, { onDelete: "set null" }),
    applicationId: uuid("application_id").references(() => applications.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by"),
    createdAt: ts("created_at").notNull().defaultNow(),
    completedAt: ts("completed_at"),
  },
  (t) => [index("tasks_assigned_idx").on(t.assignedToId), index("tasks_status_idx").on(t.status)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body"),
    link: text("link"),
    read: boolean("read").notNull().default(false),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.read)],
);

export const internalNotes = pgTable(
  "internal_notes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    applicantId: uuid("applicant_id")
      .notNull()
      .references(() => applicants.id, { onDelete: "cascade" }),
    applicationId: uuid("application_id").references(() => applications.id, { onDelete: "cascade" }),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("notes_applicant_idx").on(t.applicantId)],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    userName: text("user_name"),
    action: text("action").notNull(),
    entity: text("entity"),
    entityId: text("entity_id"),
    details: jsonb("details").$type<Record<string, unknown>>(),
    ip: text("ip"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt), index("audit_entity_idx").on(t.entity, t.entityId), index("audit_user_idx").on(t.userId)],
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<unknown>(),
});
