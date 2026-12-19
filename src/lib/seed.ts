import { count } from "drizzle-orm";
import { db } from "@/db";
import { countries, documentRequirements, roles, visaCategories } from "@/db/schema";
import { DEFAULT_ROLE_PERMS, ROLES } from "@/lib/constants";
import { flagEmoji } from "@/lib/utils";

type Cat = { purpose: string; name: string; eligibility: string; url?: string };
type Seed = { code: string; name: string; overview: string; links: { label: string; url: string }[]; cats: Cat[] };

const GEN = "Typical criteria only — administrators must confirm current rules on the official immigration website before advising clients.";

const COUNTRIES: Seed[] = [
  {
    code: "rs", name: "Serbia",
    overview: "Serbia offers short-stay (type C) visas and temporary residence permits for work, study and family reunification, administered by the Ministry of Foreign Affairs and the Ministry of Interior.",
    links: [
      { label: "Ministry of Foreign Affairs — Visas", url: "https://www.mfa.gov.rs/en" },
      { label: "Ministry of Interior", url: "https://www.mup.gov.rs/wps/portal/en" },
    ],
    cats: [
      { purpose: "visitor", name: "Short-stay Visitor / Tourist Visa (Type C)", eligibility: `Valid passport, proof of funds, accommodation and return travel. ${GEN}` },
      { purpose: "business", name: "Short-stay Business Visa (Type C)", eligibility: `Invitation from a Serbian company, proof of business purpose and funds. ${GEN}` },
      { purpose: "work", name: "Temporary Residence & Work Permit", eligibility: `Employer offer, work permit through the National Employment Service, clean criminal record. ${GEN}` },
      { purpose: "student", name: "Temporary Residence for Education", eligibility: `Enrolment confirmation from an accredited institution, proof of funds and accommodation. ${GEN}` },
      { purpose: "family", name: "Temporary Residence — Family Reunification", eligibility: `Proof of family relationship with a Serbian citizen or resident, accommodation and funds. ${GEN}` },
    ],
  },
  {
    code: "sg", name: "Singapore",
    overview: "Singapore's immigration is managed by ICA (visit and long-term passes) and MOM (work passes). Pass types depend on salary, qualifications and employer sponsorship.",
    links: [
      { label: "Immigration & Checkpoints Authority (ICA)", url: "https://www.ica.gov.sg" },
      { label: "Ministry of Manpower (MOM)", url: "https://www.mom.gov.sg" },
    ],
    cats: [
      { purpose: "visitor", name: "Visit / Social Visit Pass", eligibility: `Valid passport, onward travel, sufficient funds; visa requirement depends on nationality. ${GEN}` },
      { purpose: "business", name: "Business Visit / EntrePass", eligibility: `Business visit invitation or qualifying start-up for EntrePass. ${GEN}` },
      { purpose: "work", name: "Employment Pass / S Pass", eligibility: `Employer sponsorship, qualifying salary and qualifications assessed by MOM. ${GEN}` },
      { purpose: "student", name: "Student's Pass", eligibility: `Acceptance by an approved Singapore education institution. ${GEN}` },
      { purpose: "family", name: "Dependant's Pass / Long-Term Visit Pass", eligibility: `Sponsoring pass holder or citizen/PR, proof of relationship. ${GEN}` },
    ],
  },
  {
    code: "md", name: "Moldova",
    overview: "Moldova issues short-stay and long-stay visas and temporary residence permits through the Ministry of Foreign Affairs and the Bureau for Migration and Asylum.",
    links: [
      { label: "Ministry of Foreign Affairs — Visas", url: "https://www.mfa.gov.md/en" },
      { label: "Bureau for Migration and Asylum", url: "https://bma.gov.md/en" },
    ],
    cats: [
      { purpose: "visitor", name: "Short-stay Visitor / Tourist Visa", eligibility: `Valid passport, accommodation, funds and return travel; some nationalities are visa-exempt. ${GEN}` },
      { purpose: "business", name: "Short-stay Business Visa", eligibility: `Invitation from a registered Moldovan company or authority. ${GEN}` },
      { purpose: "work", name: "Long-stay Work Visa & Residence Permit", eligibility: `Employer offer, work authorisation from the migration authority. ${GEN}` },
      { purpose: "student", name: "Long-stay Study Visa", eligibility: `Admission letter from a Moldovan university and proof of funds. ${GEN}` },
      { purpose: "family", name: "Long-stay Family Reunification Visa", eligibility: `Proof of relationship with a Moldovan citizen or resident. ${GEN}` },
    ],
  },
  {
    code: "my", name: "Malaysia",
    overview: "Malaysia's Immigration Department and Expatriate Services Division handle visit visas/eVisas, employment passes, student passes and dependant passes.",
    links: [
      { label: "Immigration Department of Malaysia", url: "https://www.imi.gov.my" },
      { label: "Malaysia eVisa", url: "https://malaysiavisa.imi.gov.my" },
    ],
    cats: [
      { purpose: "visitor", name: "Visit Visa / eVisa / Social Visit Pass", eligibility: `Valid passport (6 months+), funds and return ticket; eVisa availability depends on nationality. ${GEN}` },
      { purpose: "business", name: "Professional Visit Pass / Business Visit", eligibility: `Invitation letter from a Malaysian company and purpose of visit. ${GEN}` },
      { purpose: "work", name: "Employment Pass", eligibility: `Employer approval via ESD, minimum salary and qualifications. ${GEN}` },
      { purpose: "student", name: "Student Pass", eligibility: `Offer from an approved institution via EMGS. ${GEN}` },
      { purpose: "family", name: "Dependant Pass / Long-Term Social Visit Pass", eligibility: `Sponsor holding a qualifying pass or citizenship and proof of relationship. ${GEN}` },
    ],
  },
  {
    code: "au", name: "Australia",
    overview: "Australian visas are lodged online with the Department of Home Affairs. Subclass, stream and points/sponsorship requirements vary — always confirm the current subclass rules.",
    links: [
      { label: "Department of Home Affairs — Visas", url: "https://immi.homeaffairs.gov.au" },
      { label: "ImmiAccount", url: "https://online.immi.gov.au/lusc/login" },
    ],
    cats: [
      { purpose: "visitor", name: "Visitor Visa (Subclass 600) — Tourist stream", eligibility: `Genuine temporary entrant, sufficient funds, good character and health. ${GEN}` },
      { purpose: "business", name: "Visitor Visa (Subclass 600) — Business Visitor stream", eligibility: `Business activities only (meetings, negotiations); no work. ${GEN}` },
      { purpose: "work", name: "Employer-sponsored / Skilled Work Visa", eligibility: `Approved sponsor or skills assessment, occupation on the relevant list. ${GEN}` },
      { purpose: "student", name: "Student Visa (Subclass 500)", eligibility: `Confirmation of Enrolment, Genuine Student requirement, funds and OSHC. ${GEN}` },
      { purpose: "family", name: "Partner / Family Visa", eligibility: `Sponsorship by an Australian citizen or permanent resident, evidence of relationship. ${GEN}` },
    ],
  },
  {
    code: "nz", name: "New Zealand",
    overview: "Immigration New Zealand (INZ) processes visitor, work, student and resident visas. Many applications are lodged online via RealMe.",
    links: [
      { label: "Immigration New Zealand", url: "https://www.immigration.govt.nz" },
      { label: "INZ Online Services", url: "https://onlineservices.immigration.govt.nz" },
    ],
    cats: [
      { purpose: "visitor", name: "Visitor Visa", eligibility: `Genuine visit intention, funds, onward travel, good character and health. ${GEN}` },
      { purpose: "business", name: "Visitor Visa — Business Purpose", eligibility: `Short business activities such as meetings and conferences; no paid work. ${GEN}` },
      { purpose: "work", name: "Accredited Employer Work Visa", eligibility: `Job offer from an accredited employer meeting the pay/skills requirements. ${GEN}` },
      { purpose: "student", name: "Student Visa", eligibility: `Offer of place from an approved provider, funds and tuition payment evidence. ${GEN}` },
      { purpose: "family", name: "Partner / Family Visa", eligibility: `Genuine and stable relationship with a NZ citizen or resident. ${GEN}` },
    ],
  },
  {
    code: "sa", name: "Saudi Arabia",
    overview: "Saudi Arabia issues tourist eVisas, business and work visas through the Ministry of Foreign Affairs portal. Work visas require employer sponsorship.",
    links: [
      { label: "Saudi Visa Portal (MOFA)", url: "https://visa.mofa.gov.sa" },
      { label: "Ministry of Foreign Affairs", url: "https://www.mofa.gov.sa" },
    ],
    cats: [
      { purpose: "visitor", name: "Tourist / Visit eVisa", eligibility: `Eligible nationality or residency, valid passport, travel insurance. ${GEN}` },
      { purpose: "business", name: "Business Visit Visa", eligibility: `Invitation from a Saudi entity and commercial registration details. ${GEN}` },
      { purpose: "work", name: "Employment Visa", eligibility: `Employer sponsorship, work visa authorisation, degree/medical/police clearance as required. ${GEN}` },
      { purpose: "family", name: "Family Visit / Dependent Visa", eligibility: `Sponsor residing in Saudi Arabia and proof of family relationship. ${GEN}` },
    ],
  },
];

type Req = [string, string, boolean];
const COMMON: Req[] = [
  ["Passport", "Passport bio page (valid 6+ months)", true],
  ["Photograph", "Recent passport-size photograph", true],
];
const TEMPLATES: Record<string, Req[]> = {
  visitor: [
    ...COMMON,
    ["Bank Statement", "Bank statement — last 6 months", true],
    ["Accommodation", "Accommodation booking or host details", true],
    ["Flight Itinerary", "Flight itinerary / return ticket reservation", true],
    ["Employment Certificate", "Employment certificate or business proof", false],
    ["Travel History", "Previous travel / visa history", false],
  ],
  business: [
    ...COMMON,
    ["Invitation Letter", "Business invitation letter", true],
    ["Bank Statement", "Bank statement — last 6 months", true],
    ["Employment Certificate", "Employment certificate / company registration", true],
    ["Flight Itinerary", "Flight itinerary", true],
    ["Accommodation", "Accommodation booking", false],
  ],
  work: [
    ...COMMON,
    ["Job Offer", "Job offer letter", true],
    ["Employment Contract", "Signed employment contract", true],
    ["Educational Certificate", "Educational certificates / transcripts", true],
    ["Police Clearance", "Police clearance certificate", true],
    ["Medical Documents", "Medical examination report", true],
    ["Employment Certificate", "Previous employment certificates", false],
    ["Bank Statement", "Bank statement", false],
  ],
  student: [
    ...COMMON,
    ["Educational Certificate", "Academic certificates / transcripts", true],
    ["Additional Supporting Documents", "Offer / admission letter from institution", true],
    ["Bank Solvency", "Bank solvency / proof of tuition and living funds", true],
    ["Police Clearance", "Police clearance certificate", true],
    ["Medical Documents", "Medical examination report", true],
    ["Accommodation", "Accommodation arrangement", false],
  ],
  family: [
    ...COMMON,
    ["National ID", "National ID of applicant", true],
    ["Additional Supporting Documents", "Proof of relationship (marriage / birth certificate)", true],
    ["Police Clearance", "Police clearance certificate", true],
    ["Medical Documents", "Medical examination report", true],
    ["Bank Statement", "Sponsor financial evidence", true],
    ["Accommodation", "Accommodation details", false],
  ],
};

let ensured = false;

export async function ensureCatalog() {
  if (ensured) return;
  const [r] = await db.select({ n: count() }).from(roles);
  if (r.n === 0) {
    await db.insert(roles).values(ROLES.map((x) => ({ key: x.key, label: x.label, description: x.description, permissions: DEFAULT_ROLE_PERMS[x.key] })));
  }
  const [c] = await db.select({ n: count() }).from(countries);
  if (c.n === 0) {
    let order = 0;
    for (const s of COUNTRIES) {
      const [row] = await db
        .insert(countries)
        .values({ code: s.code, name: s.name, flag: flagEmoji(s.code), overview: s.overview, officialLinks: s.links, sortOrder: order++ })
        .returning();
      for (const cat of s.cats) {
        const [vc] = await db
          .insert(visaCategories)
          .values({ countryId: row.id, purpose: cat.purpose, name: cat.name, eligibility: cat.eligibility, officialUrl: s.links[0].url, currency: "USD" })
          .returning();
        await db.insert(documentRequirements).values(
          TEMPLATES[cat.purpose].map(([category, name, required], i) => ({ visaCategoryId: vc.id, category, name, required, sortOrder: i })),
        );
      }
    }
  }
  ensured = true;
}
