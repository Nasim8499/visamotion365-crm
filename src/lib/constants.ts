export const ROLES = [
  { key: "super_admin", label: "Super Admin", description: "Full platform control including roles, permissions and audit logs." },
  { key: "admin", label: "Admin", description: "Manages clients, applicants, applications, catalog and staff." },
  { key: "consultant", label: "Visa Consultant", description: "Advises clients, builds applicant profiles and manages applications." },
  { key: "doc_officer", label: "Documentation Officer", description: "Collects, reviews and verifies applicant documents." },
  { key: "app_officer", label: "Application Officer", description: "Prepares applications and updates processing status." },
  { key: "client", label: "Client", description: "Client portal access to own profile and applications only." },
] as const;
export type RoleKey = (typeof ROLES)[number]["key"];
export const STAFF_ROLES = ROLES.filter((r) => r.key !== "client");
export const roleLabel = (k: string) => ROLES.find((r) => r.key === k)?.label ?? k;

export const PERMISSIONS = [
  { key: "clients.view", label: "View clients" },
  { key: "clients.manage", label: "Create / edit / delete clients" },
  { key: "applicants.view", label: "View applicants" },
  { key: "applicants.manage", label: "Create / edit / delete applicants" },
  { key: "applications.view", label: "View applications" },
  { key: "applications.manage", label: "Create / edit applications" },
  { key: "applications.status", label: "Update application status" },
  { key: "applications.assign", label: "Assign applications to staff" },
  { key: "documents.view", label: "View documents" },
  { key: "documents.upload", label: "Upload documents" },
  { key: "documents.verify", label: "Review / verify / delete documents" },
  { key: "appointments.manage", label: "Manage appointments" },
  { key: "notes.manage", label: "Add internal notes" },
  { key: "passport.reveal", label: "Reveal full passport numbers" },
  { key: "catalog.manage", label: "Manage countries, visa categories & checklists" },
  { key: "staff.view", label: "View staff & workload" },
  { key: "staff.manage", label: "Create / edit staff accounts" },
  { key: "reports.view", label: "View reports & export data" },
  { key: "audit.view", label: "View audit logs" },
  { key: "settings.manage", label: "Configure agency & notifications" },
] as const;
export const ALL_PERMISSIONS: string[] = PERMISSIONS.map((p) => p.key);

export const DEFAULT_ROLE_PERMS: Record<RoleKey, string[]> = {
  super_admin: ALL_PERMISSIONS,
  admin: ALL_PERMISSIONS,
  consultant: [
    "clients.view", "clients.manage", "applicants.view", "applicants.manage", "applications.view", "applications.manage",
    "applications.status", "documents.view", "documents.upload", "appointments.manage", "notes.manage", "staff.view", "reports.view",
  ],
  doc_officer: [
    "clients.view", "applicants.view", "applications.view", "documents.view", "documents.upload", "documents.verify",
    "notes.manage", "passport.reveal", "staff.view",
  ],
  app_officer: [
    "clients.view", "applicants.view", "applications.view", "applications.manage", "applications.status", "documents.view",
    "documents.upload", "appointments.manage", "notes.manage", "passport.reveal", "staff.view",
  ],
  client: [],
};

export const STATUSES = [
  { key: "new_lead", label: "New Lead" },
  { key: "initial_consultation", label: "Initial Consultation" },
  { key: "profile_assessment", label: "Profile Assessment" },
  { key: "eligibility_review", label: "Eligibility Review" },
  { key: "document_collection", label: "Document Collection" },
  { key: "documentation_verification", label: "Documentation Verification" },
  { key: "application_preparation", label: "Application Preparation" },
  { key: "client_approval", label: "Client Approval" },
  { key: "submission", label: "Submission" },
  { key: "processing", label: "Processing" },
  { key: "additional_info", label: "Additional Information Requested" },
  { key: "decision_received", label: "Decision Received" },
  { key: "completed", label: "Completed / Closed" },
] as const;
export const statusLabel = (k: string) => STATUSES.find((s) => s.key === k)?.label ?? k;
export const statusIndex = (k: string) => Math.max(0, STATUSES.findIndex((s) => s.key === k));
/** Statuses that must be backed by verified evidence recorded by staff. */
export const EVIDENCE_STATUSES = ["submission", "processing", "decision_received", "completed"];
export const REVIEW_STATUSES = ["profile_assessment", "eligibility_review", "documentation_verification"];
export const SUBMITTED_STATUSES = ["submission", "processing", "additional_info", "decision_received", "completed"];
export const OUTCOMES = [
  { key: "approved", label: "Approved / Granted" },
  { key: "rejected", label: "Refused / Rejected" },
  { key: "withdrawn", label: "Withdrawn" },
] as const;

export const PURPOSES = [
  { key: "work", label: "Work Visa", icon: "💼" },
  { key: "visitor", label: "Visitor / Tourist Visa", icon: "🧳" },
  { key: "business", label: "Business Visa", icon: "🤝" },
  { key: "student", label: "Student Visa", icon: "🎓" },
  { key: "family", label: "Family Visa", icon: "👨‍👩‍👧" },
] as const;
export const purposeLabel = (k: string) => PURPOSES.find((p) => p.key === k)?.label ?? k;
export const purposeIcon = (k: string) => PURPOSES.find((p) => p.key === k)?.icon ?? "🛂";

export const DOC_CATEGORIES = [
  "Passport", "National ID", "Photograph", "Bank Statement", "Bank Solvency", "Employment Certificate", "Job Offer",
  "Employment Contract", "Educational Certificate", "Travel History", "Police Clearance", "Medical Documents",
  "Accommodation", "Flight Itinerary", "Invitation Letter", "Additional Supporting Documents",
] as const;

export const DOC_STATUSES = [
  { key: "required", label: "Required" },
  { key: "uploaded", label: "Uploaded" },
  { key: "under_review", label: "Under Review" },
  { key: "verified", label: "Verified" },
  { key: "rejected", label: "Rejected" },
  { key: "resubmission_required", label: "Resubmission Required" },
] as const;
export const docStatusLabel = (k: string) => DOC_STATUSES.find((s) => s.key === k)?.label ?? k;
export const REVIEW_ACTIONS = DOC_STATUSES.filter((s) => ["under_review", "verified", "rejected", "resubmission_required"].includes(s.key));

export const ALLOWED_EXT = ["pdf", "jpg", "jpeg", "png", "docx"] as const;
export const MAX_FILE_BYTES = 20 * 1024 * 1024;

export const APPOINTMENT_TYPES = ["consultation", "document review", "biometrics", "embassy / VFS visit", "interview", "follow-up"];

export const COUNTRY_ACCENTS: Record<string, [string, string]> = {
  rs: ["#c6363c", "#0c4076"],
  sg: ["#ef3340", "#f97316"],
  md: ["#0046ae", "#ffd200"],
  my: ["#cc0001", "#010066"],
  au: ["#012169", "#e4002b"],
  nz: ["#00247d", "#cc142b"],
  sa: ["#006c35", "#22c55e"],
};
export const accentFor = (code: string): [string, string] => COUNTRY_ACCENTS[code] ?? ["#4f46e5", "#3b82f6"];

export const GENDERS = ["Male", "Female", "Other"];
