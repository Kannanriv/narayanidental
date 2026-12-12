/**
 * Idempotent demo seed for Narayani Dental Clinic.
 *   npm run db:seed
 * Wipes every app table (TRUNCATE … RESTART IDENTITY CASCADE) and recreates rich, fictional demo data.
 * Never put real patient data here.
 */
import { PrismaClient, type AppointmentStatus, type AppointmentSource, type Gender, type PaymentMethod, type Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  BLOG_POSTS,
  CATEGORIES,
  CLINIC,
  DOCTORS,
  ENQUIRIES,
  FAQS,
  GALLERY,
  REVIEWS,
  SERVICES,
  STAFF_USERS,
  STATS,
  VIDEOS,
  WHY_US,
  img,
  ytThumb,
  type DoctorKey,
} from "./seed-content";

const db = new PrismaClient();

// ───────────────────────────── Time helpers (IST) ─────────────────────────────

const IST_OFFSET_MIN = 330;
const MIN = 60_000;
const DAY = 86_400_000;

function istTodayStr(): string {
  return new Date(Date.now() + IST_OFFSET_MIN * MIN).toISOString().slice(0, 10);
}
function addDays(dateStr: string, n: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) + n * DAY).toISOString().slice(0, 10);
}
function istToUtc(dateStr: string, minutes: number): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) + (minutes - IST_OFFSET_MIN) * MIN);
}
const weekdayOf = (dateStr: string) => new Date(`${dateStr}T00:00:00Z`).getUTCDay();
const dateOnly = (dateStr: string) => new Date(`${dateStr}T00:00:00Z`);
const istYear = (d: Date) => new Date(d.getTime() + IST_OFFSET_MIN * MIN).getUTCFullYear();
const daysAgo = (n: number, hourIst = 11) => istToUtc(addDays(TODAY, -n), hourIst * 60);

const TODAY = istTodayStr();
const NOW = new Date();

// ───────────────────────────── Deterministic randomness ─────────────────────────────

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(20261025);
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
const chance = (p: number) => rng() < p;
const randInt = (lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
const pad = (n: number, w: number) => String(n).padStart(w, "0");
const rupees = (r: number) => r * 100; // → paise

// ───────────────────────────── Schedules ─────────────────────────────

type Win = [number, number];
const MON_SAT: Win[] = [
  [570, 810],
  [990, 1230],
];
const SCHEDULES: Record<DoctorKey, { slot: number; days: Record<number, Win[]> }> = {
  narayani: { slot: 15, days: { 0: [[600, 780]], 1: MON_SAT, 2: MON_SAT, 3: MON_SAT, 4: MON_SAT, 5: MON_SAT, 6: MON_SAT } },
  arjun: { slot: 15, days: { 1: MON_SAT, 2: MON_SAT, 3: MON_SAT, 4: MON_SAT, 5: MON_SAT, 6: MON_SAT } },
  kavya: { slot: 30, days: { 1: MON_SAT, 2: MON_SAT, 3: MON_SAT, 5: MON_SAT, 6: MON_SAT } }, // Thursdays off
};

const HOLIDAYS = [
  { date: "2026-11-08", name: "Deepavali" },
  { date: "2026-12-25", name: "Christmas" },
  { date: "2027-01-15", name: "Pongal" },
  { date: "2027-01-26", name: "Republic Day" },
];
const HOLIDAY_SET = new Set(HOLIDAYS.map((h) => h.date));
const LEAVE = { doctor: "arjun" as DoctorKey, from: addDays(TODAY, 7), to: addDays(TODAY, 8), reason: "Implant conference, Chennai" };

const CHAIRS = ["Chair 1 – Endo suite", "Chair 2 – Implant suite", "Chair 3 – General"] as const;
type ChairName = (typeof CHAIRS)[number];
const CHAIR_PREF: Record<DoctorKey, ChairName[]> = {
  narayani: [CHAIRS[0], CHAIRS[2], CHAIRS[1]],
  arjun: [CHAIRS[1], CHAIRS[2], CHAIRS[0]],
  kavya: [CHAIRS[2], CHAIRS[0], CHAIRS[1]],
};

function worksOn(doc: DoctorKey, dateStr: string, ignoreHoliday = false): boolean {
  if (!SCHEDULES[doc].days[weekdayOf(dateStr)]) return false;
  if (!ignoreHoliday && HOLIDAY_SET.has(dateStr)) return false;
  if (doc === LEAVE.doctor && dateStr >= LEAVE.from && dateStr <= LEAVE.to) return false;
  return true;
}

// Occupancy tracking — the DB rejects overlaps per doctor and per chair, so the generator must never produce them.
const busy = new Map<string, Array<[number, number]>>();
const isFree = (key: string, s: number, e: number) => !(busy.get(key) ?? []).some(([a, b]) => s < b && a < e);
function occupy(key: string, s: number, e: number) {
  const list = busy.get(key) ?? [];
  list.push([s, e]);
  busy.set(key, list);
}

function findSlot(
  dateStr: string,
  doc: DoctorKey,
  dur: number,
  patient: PKey,
  mode: "first" | "random",
  afterMin = 0,
): { startMin: number; chair: ChairName } | null {
  const { slot, days } = SCHEDULES[doc];
  const options: Array<{ startMin: number; chair: ChairName }> = [];
  for (const [ws, we] of days[weekdayOf(dateStr)] ?? []) {
    for (let m = ws; m + dur <= we; m += slot) {
      if (m < afterMin) continue;
      const s = istToUtc(dateStr, m).getTime();
      const e = s + dur * MIN;
      if (!isFree(`d:${doc}`, s, e) || !isFree(`p:${patient}`, s, e)) continue;
      const chair = CHAIR_PREF[doc].find((c) => isFree(`c:${c}`, s, e));
      if (!chair) continue;
      options.push({ startMin: m, chair });
      if (mode === "first") return options[0];
    }
  }
  return options.length ? pick(options) : null;
}

// ───────────────────────────── Patients ─────────────────────────────

type PKey =
  | "priya"
  | "aarav"
  | "lakshmi"
  | "rajesh"
  | "suresh"
  | "meena"
  | "karthik"
  | "divya"
  | "irfan"
  | "anitha"
  | "ishaan"
  | "venkatesh"
  | "sowmya"
  | "arun"
  | "fathima";

type PatientSeed = {
  key: PKey;
  account: string;
  relation: string;
  firstName: string;
  lastName: string;
  age: number;
  gender: Gender;
  city: string;
  pincode: string;
  address: string;
  blood?: string;
  occupation?: string;
  email?: string;
  emergency?: [string, string];
  referredBy?: string;
  complete: boolean;
  history?: {
    allergies?: string;
    conditions?: string[];
    medications?: string;
    past?: string;
    smoker?: boolean;
    alcohol?: boolean;
  };
};

const PATIENTS: PatientSeed[] = [
  {
    key: "priya",
    account: "9876543210",
    relation: "Self",
    firstName: "Priya",
    lastName: "Raman",
    age: 34,
    gender: "FEMALE",
    city: "Hosur",
    pincode: "635109",
    address: "14, 2nd Cross, Shanthi Nagar, Bagalur Road",
    blood: "B+",
    occupation: "Software engineer",
    email: "priya.raman@example.com",
    emergency: ["Raman Srinivasan", "9876543211"],
    referredBy: "Google search",
    complete: true,
    history: {
      allergies: "Penicillin causes a mild rash (tolerated amoxicillin in 2023 without reaction)",
      conditions: ["Thyroid disorder"],
      medications: "Thyroxine 50 mcg once daily",
      past: "Fillings on upper molars in 2019. Scaling once a year.",
    },
  },
  {
    key: "aarav",
    account: "9876543210",
    relation: "Son",
    firstName: "Aarav",
    lastName: "Raman",
    age: 9,
    gender: "MALE",
    city: "Hosur",
    pincode: "635109",
    address: "14, 2nd Cross, Shanthi Nagar, Bagalur Road",
    blood: "B+",
    occupation: "Student, Class 4",
    emergency: ["Priya Raman", "9876543210"],
    complete: true,
    history: { past: "No previous dental treatment." },
  },
  {
    key: "lakshmi",
    account: "9876543210",
    relation: "Mother",
    firstName: "Lakshmi",
    lastName: "Venkatesan",
    age: 63,
    gender: "FEMALE",
    city: "Hosur",
    pincode: "635109",
    address: "14, 2nd Cross, Shanthi Nagar, Bagalur Road",
    blood: "O+",
    occupation: "Retired teacher",
    emergency: ["Priya Raman", "9876543210"],
    complete: true,
    history: {
      conditions: ["Diabetes", "High blood pressure"],
      medications: "Metformin 500 mg twice daily, Telmisartan 40 mg once daily",
      past: "Two lower back teeth extracted in 2021. Partial denture not worn.",
    },
  },
  {
    key: "rajesh",
    account: "9876501234",
    relation: "Self",
    firstName: "Rajesh",
    lastName: "Kumar",
    age: 45,
    gender: "MALE",
    city: "Hosur",
    pincode: "635126",
    address: "Plot 22, SIPCOT Phase 1",
    blood: "A+",
    occupation: "Production manager",
    emergency: ["Kala Rajesh", "9876501235"],
    complete: true,
    history: { conditions: ["High blood pressure"], medications: "Amlodipine 5 mg", smoker: true, past: "Root canal on 16 in 2018." },
  },
  {
    key: "suresh",
    account: "9845012301",
    relation: "Self",
    firstName: "Suresh",
    lastName: "Babu",
    age: 52,
    gender: "MALE",
    city: "Bagalur",
    pincode: "635103",
    address: "Near Bus Stand, Bagalur",
    blood: "B+",
    occupation: "Farmer",
    complete: true,
    history: { conditions: ["Diabetes"], medications: "Glimepiride 1 mg", past: "Extraction of 46 years ago." },
  },
  {
    key: "meena",
    account: "9845012302",
    relation: "Self",
    firstName: "Meena",
    lastName: "Krishnan",
    age: 41,
    gender: "FEMALE",
    city: "Krishnagiri",
    pincode: "635001",
    address: "8, Gandhi Road",
    blood: "A-",
    occupation: "School teacher",
    complete: true,
    history: { allergies: "Sulpha drugs", past: "Regular check-ups." },
  },
  {
    key: "karthik",
    account: "9845012303",
    relation: "Self",
    firstName: "Karthik",
    lastName: "Subramanian",
    age: 29,
    gender: "MALE",
    city: "Electronic City",
    pincode: "560100",
    address: "Flat 3B, Neeladri Road, Electronic City Phase 1",
    blood: "O+",
    occupation: "Product designer",
    email: "karthik.s@example.com",
    referredBy: "Colleague",
    complete: true,
    history: { past: "Braces as a teenager, retainer lost. Mild relapse." },
  },
  {
    key: "divya",
    account: "9845012304",
    relation: "Self",
    firstName: "Divya",
    lastName: "Nair",
    age: 27,
    gender: "FEMALE",
    city: "Hosur",
    pincode: "635109",
    address: "Mathigiri Main Road",
    blood: "AB+",
    occupation: "HR executive",
    complete: true,
    history: { past: "No major treatment." },
  },
  {
    key: "irfan",
    account: "9845012305",
    relation: "Self",
    firstName: "Mohammed",
    lastName: "Irfan",
    age: 38,
    gender: "MALE",
    city: "Attibele",
    pincode: "562107",
    address: "Sarjapur Road, Attibele",
    blood: "B-",
    occupation: "Logistics supervisor",
    complete: true,
    history: { conditions: ["Asthma"], medications: "Salbutamol inhaler as needed", smoker: false },
  },
  {
    key: "anitha",
    account: "9845012306",
    relation: "Self",
    firstName: "Anitha",
    lastName: "Gowda",
    age: 47,
    gender: "FEMALE",
    city: "Denkanikottai",
    pincode: "635107",
    address: "Temple Street, Denkanikottai",
    blood: "O-",
    occupation: "Homemaker",
    complete: true,
    history: { conditions: ["Thyroid disorder"], medications: "Thyroxine 75 mcg" },
  },
  {
    key: "ishaan",
    account: "9845012306",
    relation: "Son",
    firstName: "Ishaan",
    lastName: "Gowda",
    age: 7,
    gender: "MALE",
    city: "Denkanikottai",
    pincode: "635107",
    address: "Temple Street, Denkanikottai",
    occupation: "Student, Class 2",
    complete: true,
    history: { past: "First dental visit." },
  },
  {
    key: "venkatesh",
    account: "9845012307",
    relation: "Self",
    firstName: "Venkatesh",
    lastName: "Reddy",
    age: 58,
    gender: "MALE",
    city: "Hosur",
    pincode: "635109",
    address: "Rayakottai Road",
    blood: "A+",
    occupation: "Retired bank officer",
    complete: true,
    history: { conditions: ["Heart condition"], medications: "Aspirin 75 mg, Atorvastatin 10 mg", past: "Bridge on lower left placed 2012." },
  },
  {
    key: "sowmya",
    account: "9845012308",
    relation: "Self",
    firstName: "Sowmya",
    lastName: "Ramesh",
    age: 31,
    gender: "FEMALE",
    city: "Electronic City",
    pincode: "560100",
    address: "Doddathoguru, Electronic City",
    blood: "O+",
    occupation: "QA engineer",
    complete: true,
    history: { past: "Wisdom teeth removed 2020." },
  },
  {
    key: "arun",
    account: "9845012309",
    relation: "Self",
    firstName: "Arun Kumar",
    lastName: "Selvam",
    age: 24,
    gender: "MALE",
    city: "Hosur",
    pincode: "635109",
    address: "Alasanatham",
    occupation: "Diploma student",
    complete: false,
  },
  {
    key: "fathima",
    account: "9845012310",
    relation: "Self",
    firstName: "Fathima",
    lastName: "Begum",
    age: 36,
    gender: "FEMALE",
    city: "Krishnagiri",
    pincode: "635001",
    address: "Old Pet, Krishnagiri",
    complete: false,
  },
];

// ───────────────────────────── Clinical templates ─────────────────────────────

type RxItem = { medicine: string; dosage: string; duration: string; instructions?: string };
const RX: Record<string, { items: RxItem[]; advice: string }> = {
  endo: {
    items: [
      { medicine: "Amoxicillin 500 mg capsule", dosage: "1-0-1", duration: "5 days", instructions: "After food" },
      { medicine: "Ibuprofen 400 mg + Paracetamol 325 mg tablet", dosage: "SOS", duration: "3 days", instructions: "After food, only if pain; max 3 a day" },
      { medicine: "Pantoprazole 40 mg tablet", dosage: "1-0-0", duration: "5 days", instructions: "Before breakfast" },
    ],
    advice: "Avoid chewing hard food on the treated side until the crown is placed. Tenderness for 2–3 days is normal.",
  },
  surgical: {
    items: [
      { medicine: "Amoxicillin 500 mg + Clavulanic acid 125 mg tablet", dosage: "1-0-1", duration: "5 days", instructions: "After food" },
      { medicine: "Metronidazole 400 mg tablet", dosage: "1-1-1", duration: "5 days", instructions: "After food; avoid alcohol" },
      { medicine: "Ibuprofen 400 mg + Paracetamol 325 mg tablet", dosage: "1-0-1", duration: "3 days", instructions: "After food" },
      { medicine: "Chlorhexidine 0.2% mouthwash", dosage: "10 ml rinse 1-0-1", duration: "7 days", instructions: "Start the next day; do not swallow" },
      { medicine: "Pantoprazole 40 mg tablet", dosage: "1-0-0", duration: "5 days", instructions: "Before breakfast" },
    ],
    advice: "Cold pack on the cheek for the first 6 hours. Soft, cool food today. No spitting, smoking or straws for 48 hours.",
  },
  gum: {
    items: [
      { medicine: "Chlorhexidine 0.2% mouthwash", dosage: "10 ml rinse 1-0-1", duration: "14 days", instructions: "30 minutes after brushing" },
    ],
    advice: "Brush twice daily with a soft brush. Use interdental brushes once a day.",
  },
  sensitivity: {
    items: [
      { medicine: "Potassium nitrate 5% desensitising toothpaste", dosage: "Twice daily", duration: "4 weeks", instructions: "Leave on teeth for 1 minute before rinsing" },
    ],
    advice: "Avoid tea, coffee and coloured foods for 48 hours after whitening.",
  },
  pain: {
    items: [{ medicine: "Ibuprofen 400 mg + Paracetamol 325 mg tablet", dosage: "SOS", duration: "3 days", instructions: "After food, only if pain" }],
    advice: "Warm salt-water rinses after meals.",
  },
};

type Clinical = {
  complaint: string;
  diagnosis: string;
  treatment: string;
  notes?: string;
  nextVisit?: string;
  followUpDays?: number;
  teeth?: Array<{ tooth: number; condition: string; procedure?: string; notes?: string }>;
  rx?: keyof typeof RX;
};

const RCT_TEETH = [16, 26, 36, 46, 37, 47, 14, 24, 25, 45];
const FILL_TEETH = [15, 17, 24, 27, 34, 35, 44, 37, 45, 14];
const usedTeeth = new Map<PKey, Set<number>>();
function freeTooth(p: PKey, options: number[]) {
  const used = usedTeeth.get(p) ?? new Set<number>();
  const t = options.find((x) => !used.has(x) && chance(0.5)) ?? options.find((x) => !used.has(x)) ?? options[0];
  used.add(t);
  usedTeeth.set(p, used);
  return t;
}

function fillerClinical(service: string, p: PKey): Clinical {
  switch (service) {
    case "root-canal-treatment": {
      const t = freeTooth(p, RCT_TEETH);
      return {
        complaint: pick([`Severe throbbing pain in ${t} region, worse at night`, `Pain on biting and sensitivity to hot food, ${t}`]),
        diagnosis: `Symptomatic irreversible pulpitis with apical periodontitis, ${t}`,
        treatment: `Single-sitting root canal treatment on ${t}; rotary instrumentation, obturation and composite core`,
        notes: `Working length confirmed with apex locator. ${t % 10 >= 6 ? "Three canals (MB, DB, P/D) located" : "Two canals located"}. Post-op IOPA satisfactory.`,
        nextVisit: `Crown preparation on ${t} in 2 weeks`,
        followUpDays: 14,
        teeth: [{ tooth: t, condition: "RCT", procedure: "Root canal treatment (single sitting)" }],
        rx: "endo",
      };
    }
    case "re-root-canal-treatment": {
      const t = freeTooth(p, RCT_TEETH);
      return {
        complaint: `Pain and gum boil over previously root-canal-treated ${t}`,
        diagnosis: `Failed endodontic treatment with periapical lesion, ${t}; missed canal suspected`,
        treatment: `Retreatment of ${t}: old gutta-percha removed, missed canal located under magnification, re-obturated`,
        notes: "Calcium hydroxide not required; canals dry. Review X-ray in 6 months.",
        followUpDays: 180,
        teeth: [{ tooth: t, condition: "RCT", procedure: "Re-root canal treatment" }],
        rx: "endo",
      };
    }
    case "tooth-coloured-fillings": {
      const t = freeTooth(p, FILL_TEETH);
      return {
        complaint: `Food sticking and mild sensitivity in ${t}`,
        diagnosis: `Class II caries, ${t}`,
        treatment: `Composite restoration on ${t}`,
        teeth: [{ tooth: t, condition: "Filled", procedure: "Composite filling" }],
      };
    }
    case "scaling-polishing":
      return {
        complaint: pick(["Bleeding gums while brushing", "Bad breath and stains on lower front teeth", "Routine cleaning"]),
        diagnosis: "Chronic generalised gingivitis with supragingival calculus",
        treatment: "Full-mouth ultrasonic scaling and polishing; oral hygiene instructions given",
        nextVisit: "Recall in 6 months",
        rx: "gum",
      };
    case "crowns-bridges": {
      const used = [...(usedTeeth.get(p) ?? [])];
      const t = used.length ? used[0] : freeTooth(p, RCT_TEETH);
      return {
        complaint: `Crown for root-canal-treated ${t}`,
        diagnosis: `Endodontically treated ${t} requiring full coverage`,
        treatment: `Zirconia crown on ${t}: preparation, digital scan, cementation after try-in`,
        teeth: [{ tooth: t, condition: "Crown", procedure: "Zirconia crown" }],
      };
    }
    case "teeth-whitening":
      return {
        complaint: "Yellowish teeth, wants a brighter smile before a family function",
        diagnosis: "Extrinsic staining; starting shade A3.5",
        treatment: "In-office whitening, 3 cycles of 15 minutes; final shade A1. Desensitiser applied.",
        rx: "sensitivity",
      };
    case "smile-design-veneers":
      return {
        complaint: "Chipped and discoloured upper front teeth",
        diagnosis: "Fractured incisal edge 11, intrinsic discolouration 21",
        treatment: "Mock-up approved; minimal preparation of 11 and 21; porcelain veneers bonded",
        teeth: [
          { tooth: 11, condition: "Crown", procedure: "Porcelain veneer" },
          { tooth: 21, condition: "Crown", procedure: "Porcelain veneer" },
        ],
      };
    case "wisdom-tooth-removal": {
      const t = freeTooth(p, [38, 48, 28, 18]);
      return {
        complaint: "Recurrent pain and swelling behind the last lower tooth",
        diagnosis: `Mesioangular impacted ${t} with pericoronitis`,
        treatment: `Surgical extraction of ${t} under local anaesthesia; 3 resorbable sutures`,
        nextVisit: "Review in 1 week",
        followUpDays: 7,
        teeth: [{ tooth: t, condition: "Missing", procedure: "Surgical extraction" }],
        rx: "surgical",
      };
    }
    case "dental-implants": {
      const t = freeTooth(p, [36, 46, 26, 16]);
      return {
        complaint: "Missing back tooth, difficulty chewing",
        diagnosis: `Missing ${t}; adequate bone on CBCT (width 6.5 mm, height 11 mm)`,
        treatment: `Implant placed at ${t} (4.0 × 10 mm), primary stability 35 Ncm, healing cap placed`,
        nextVisit: "Suture removal in 1 week; crown after 3 months",
        followUpDays: 90,
        teeth: [{ tooth: t, condition: "Implant", procedure: "Implant placement" }],
        rx: "surgical",
      };
    }
    case "dentures":
      return {
        complaint: "Loose old denture, difficulty eating",
        diagnosis: "Ill-fitting upper partial denture; resorbed ridge",
        treatment: "Final impressions and bite registration; try-in scheduled",
        nextVisit: "Try-in in 1 week",
        followUpDays: 7,
      };
    case "braces":
      return {
        complaint: "Crowded lower front teeth",
        diagnosis: "Class I malocclusion with moderate lower anterior crowding",
        treatment: "Ceramic brackets bonded upper and lower; 0.014 NiTi archwires placed",
        nextVisit: "Adjustment in 5 weeks",
        followUpDays: 35,
      };
    case "clear-aligners":
      return {
        complaint: "Gap between upper front teeth",
        diagnosis: "Midline diastema with mild spacing",
        treatment: "Attachments bonded; aligner trays 1–3 issued with wear instructions",
        nextVisit: "Review in 6 weeks",
        followUpDays: 42,
      };
    case "kids-dentistry":
      return {
        complaint: "Routine check-up",
        diagnosis: "Caries-free; deep fissures on first permanent molars",
        treatment: "Cleaning, fluoride varnish, pit and fissure sealants on 36 and 46",
        teeth: [
          { tooth: 36, condition: "Filled", procedure: "Pit and fissure sealant" },
          { tooth: 46, condition: "Filled", procedure: "Pit and fissure sealant" },
        ],
      };
    default: {
      const t = freeTooth(p, FILL_TEETH);
      return {
        complaint: pick(["Routine check-up", "Sensitivity to cold drinks", "Food lodgement between back teeth", "Second opinion on a treatment plan"]),
        diagnosis: `Early caries on ${t}; mild plaque and calculus`,
        treatment: `Oral examination and IOPA X-ray of ${t}; treatment options explained with written estimate`,
        teeth: [{ tooth: t, condition: "Caries", notes: "Watch, or composite filling" }],
      };
    }
  }
}

// ───────────────────────────── Appointment planning ─────────────────────────────

type InvoicePlan = {
  items: Array<{ service?: string; description?: string; qty?: number; unitRupees?: number }>;
  discountRupees?: number;
  pay: "PAID" | "PARTIAL" | "ISSUED";
  method?: PaymentMethod;
  split?: boolean;
  failedAttempt?: boolean;
};

type Planned = {
  patient: PKey;
  doctor: DoctorKey;
  service: string;
  date: string;
  startMin: number;
  dur: number;
  chair: ChairName;
  status: AppointmentStatus;
  source: AppointmentSource;
  reason?: string;
  cancelReason?: string;
  token?: number;
  clinical?: Clinical;
  invoice?: InvoicePlan | null; // undefined = auto for completed, null = no invoice
  planRef?: string;
  // filled after creation
  id?: string;
  code?: string;
  visitId?: string;
};

const planned: Planned[] = [];
const svcBySlug = new Map(SERVICES.map((s) => [s.slug, s]));
const durOf = (slug: string) => svcBySlug.get(slug)!.durationMins;

function place(p: Omit<Planned, "date" | "startMin" | "chair" | "dur"> & { dur?: number }, date: string, slot: { startMin: number; chair: ChairName }) {
  const dur = p.dur ?? durOf(p.service);
  const s = istToUtc(date, slot.startMin).getTime();
  const e = s + dur * MIN;
  occupy(`d:${p.doctor}`, s, e);
  occupy(`c:${slot.chair}`, s, e);
  occupy(`p:${p.patient}`, s, e);
  const row: Planned = { ...p, dur, date, startMin: slot.startMin, chair: slot.chair };
  planned.push(row);
  return row;
}

/** Books on `offset` days from today, sliding to the nearest workable day on the same side of today. */
function book(offset: number, p: Omit<Planned, "date" | "startMin" | "chair" | "dur"> & { dur?: number }): Planned | null {
  const dur = p.dur ?? durOf(p.service);
  const candidates: number[] = [];
  if (offset < 0) {
    for (let o = offset; o >= -60; o--) candidates.push(o);
    for (let o = offset + 1; o <= -1; o++) candidates.push(o);
  } else {
    for (let o = offset; o <= 21; o++) candidates.push(o);
    for (let o = offset - 1; o >= 1; o--) candidates.push(o);
  }
  for (const o of candidates) {
    const date = addDays(TODAY, o);
    if (!worksOn(p.doctor, date)) continue;
    const slot = findSlot(date, p.doctor, dur, p.patient, "random");
    if (slot) return place({ ...p, dur }, date, slot);
  }
  console.warn(`  ! could not place ${p.service} for ${p.patient}`);
  return null;
}

// ── Storylines ──

function planStorylines() {
  // Priya: RCT + crown on 36 with Dr. Narayani
  book(-52, {
    patient: "priya", doctor: "narayani", service: "consultation", status: "COMPLETED", source: "WEB",
    reason: "Pain on lower left back tooth while chewing",
    clinical: {
      complaint: "Sensitivity and pain in lower left back tooth while chewing for 2 weeks",
      diagnosis: "Deep caries 36 with symptomatic irreversible pulpitis; incipient caries 47",
      treatment: "Examination, IOPA X-ray of 36 and 47; RCT and crown on 36 advised, filling on 47",
      teeth: [
        { tooth: 36, condition: "Caries", notes: "Deep distal caries approaching pulp" },
        { tooth: 47, condition: "Caries", notes: "Incipient occlusal caries" },
      ],
      rx: "pain",
      nextVisit: "RCT on 36",
    },
    invoice: { items: [{ service: "consultation", description: "Consultation – Dr. Narayani Shankar", unitRupees: 500 }, { description: "Digital X-ray (IOPA) ×2", qty: 2, unitRupees: 200 }], pay: "PAID", method: "UPI" },
  });
  book(-45, {
    patient: "priya", doctor: "narayani", service: "root-canal-treatment", status: "COMPLETED", source: "PORTAL",
    reason: "Root canal on 36", planRef: "priya-rct",
    clinical: {
      complaint: "Planned root canal on 36",
      diagnosis: "Symptomatic irreversible pulpitis, 36",
      treatment: "Single-sitting RCT on 36: rotary instrumentation (4 canals, MB2 located), warm vertical obturation, composite core",
      notes: "Working length confirmed with apex locator. Patient comfortable throughout. Post-op IOPA satisfactory.",
      nextVisit: "Crown preparation on 36 in 3 weeks",
      followUpDays: 21,
      teeth: [{ tooth: 36, condition: "RCT", procedure: "Root canal treatment (single sitting)" }],
      rx: "endo",
    },
    invoice: { items: [{ service: "root-canal-treatment", description: "Root canal treatment – 36" }], pay: "PAID", method: "CARD" },
  });
  book(-38, {
    patient: "priya", doctor: "narayani", service: "tooth-coloured-fillings", dur: 45, status: "COMPLETED", source: "PORTAL",
    reason: "Filling on 47 and cleaning", planRef: "priya-fill",
    clinical: {
      complaint: "Planned filling and cleaning",
      diagnosis: "Incipient caries 47; mild gingivitis",
      treatment: "Composite restoration on 47; scaling and polishing",
      teeth: [{ tooth: 47, condition: "Filled", procedure: "Composite filling" }],
    },
    invoice: { items: [{ service: "tooth-coloured-fillings", description: "Composite filling – 47" }, { service: "scaling-polishing" }], pay: "PAID", method: "UPI" },
  });
  book(-20, {
    patient: "priya", doctor: "narayani", service: "crowns-bridges", status: "COMPLETED", source: "PORTAL",
    reason: "Crown preparation on 36", planRef: "priya-crown",
    clinical: {
      complaint: "Crown preparation on root-canal-treated 36",
      diagnosis: "Endodontically treated 36, asymptomatic",
      treatment: "Tooth preparation for zirconia crown on 36, digital scan, temporary crown cemented",
      nextVisit: "Crown cementation in 3–4 weeks",
      teeth: [{ tooth: 36, condition: "Crown", procedure: "Zirconia crown preparation; temporary crown" }],
    },
    invoice: { items: [{ service: "crowns-bridges", description: "Zirconia crown – 36" }], pay: "ISSUED" },
  });
  book(5, { patient: "priya", doctor: "narayani", service: "crowns-bridges", dur: 30, status: "CONFIRMED", source: "PORTAL", reason: "Crown cementation on 36" });

  // Lakshmi: implants on 46 and 26 with Dr. Arjun (diabetic)
  book(-58, {
    patient: "lakshmi", doctor: "arjun", service: "consultation", dur: 45, status: "COMPLETED", source: "PHONE",
    reason: "Missing back teeth, wants fixed teeth", planRef: "lak-plan",
    clinical: {
      complaint: "Difficulty chewing; missing lower right and upper left back teeth",
      diagnosis: "Missing 26 and 46; 18 missing. CBCT: adequate bone at both sites. Type 2 diabetes, HbA1c 6.8% (controlled)",
      treatment: "Examination and CBCT scan; implant plan for 46 and 26 explained with written estimate. Physician clearance letter requested.",
      notes: "Fasting sugar 118 mg/dL today. Advised to continue metformin on surgery day.",
      teeth: [
        { tooth: 26, condition: "Missing" },
        { tooth: 46, condition: "Missing" },
        { tooth: 18, condition: "Missing" },
      ],
    },
    invoice: { items: [{ service: "consultation", description: "Consultation – Dr. Arjun Prakash", unitRupees: 500 }, { description: "CBCT scan – full arch", unitRupees: 2500 }], pay: "PAID", method: "CASH" },
  });
  book(-44, {
    patient: "lakshmi", doctor: "arjun", service: "dental-implants", status: "COMPLETED", source: "PHONE",
    reason: "Implant placement 46", planRef: "lak-46",
    clinical: {
      complaint: "Planned implant at 46",
      diagnosis: "Missing 46; bone width 7 mm, height 12 mm",
      treatment: "Implant placed at 46 (4.5 × 10 mm), primary stability 40 Ncm, healing abutment placed; 2 sutures",
      notes: "Pre-op RBS 142 mg/dL. BP 136/84. Procedure uneventful.",
      nextVisit: "Suture removal in 7 days",
      followUpDays: 7,
      teeth: [{ tooth: 46, condition: "Implant", procedure: "Implant placement" }],
      rx: "surgical",
    },
    invoice: { items: [{ service: "dental-implants", description: "Dental implant – 46" }], pay: "PAID", method: "UPI", split: true },
  });
  book(-30, {
    patient: "lakshmi", doctor: "arjun", service: "dental-implants", status: "COMPLETED", source: "PHONE",
    reason: "Implant placement 26", planRef: "lak-26",
    clinical: {
      complaint: "Planned implant at 26",
      diagnosis: "Missing 26; sinus floor 11 mm from crest on CBCT",
      treatment: "Implant placed at 26 (4.0 × 10 mm), primary stability 35 Ncm, cover screw; 3 sutures",
      notes: "46 site healing well. Pre-op RBS 136 mg/dL.",
      nextVisit: "Suture removal in 7 days; crowns after 3 months",
      followUpDays: 7,
      teeth: [{ tooth: 26, condition: "Implant", procedure: "Implant placement" }],
      rx: "surgical",
    },
    invoice: { items: [{ service: "dental-implants", description: "Dental implant – 26" }], pay: "ISSUED", failedAttempt: true },
  });
  book(-23, {
    patient: "lakshmi", doctor: "arjun", service: "consultation", dur: 15, status: "COMPLETED", source: "PHONE",
    reason: "Suture removal 26",
    clinical: { complaint: "Post-operative review", diagnosis: "Healing satisfactory at 26 and 46", treatment: "Sutures removed at 26; oral hygiene reinforced" },
    invoice: null,
  });
  book(3, { patient: "lakshmi", doctor: "arjun", service: "consultation", dur: 30, status: "CONFIRMED", source: "PHONE", reason: "Implant healing review and crown impression for 46" });

  // Aarav: kids visit with Dr. Kavya
  book(-40, {
    patient: "aarav", doctor: "kavya", service: "kids-dentistry", status: "COMPLETED", source: "PORTAL", reason: "Check-up for my son",
    invoice: { items: [{ service: "kids-dentistry" }, { description: "Pit and fissure sealant", qty: 2, unitRupees: 600 }], pay: "PAID", method: "UPI" },
  });
  book(9, { patient: "aarav", doctor: "kavya", service: "kids-dentistry", status: "REQUESTED", source: "PORTAL", reason: "Six-month check-up" });

  // Rajesh: wisdom tooth with Dr. Arjun
  book(-33, {
    patient: "rajesh", doctor: "arjun", service: "wisdom-tooth-removal", status: "COMPLETED", source: "WEB", reason: "Pain behind lower left back tooth",
    clinical: {
      complaint: "Recurrent pain and swelling behind lower left last tooth for 3 months",
      diagnosis: "Mesioangular impacted 38 with recurrent pericoronitis",
      treatment: "Surgical extraction of 38 under LA (IANB); bone guttering, tooth sectioned; 3 resorbable sutures",
      notes: "Advised to stop smoking for at least 72 hours. BP 138/88 pre-op.",
      nextVisit: "Review in 1 week",
      followUpDays: 7,
      teeth: [{ tooth: 38, condition: "Missing", procedure: "Surgical extraction" }],
      rx: "surgical",
    },
    invoice: { items: [{ service: "wisdom-tooth-removal", description: "Surgical removal of impacted 38", unitRupees: 3500 }], pay: "PAID", method: "CASHFREE" },
  });
  book(-26, {
    patient: "rajesh", doctor: "arjun", service: "consultation", dur: 15, status: "COMPLETED", source: "PHONE", reason: "Review after extraction",
    clinical: { complaint: "Post-extraction review", diagnosis: "Socket healing well, 38 region", treatment: "Irrigation; reassured" },
    invoice: null,
  });

  // Karthik: clear aligners with Dr. Kavya
  book(-57, {
    patient: "karthik", doctor: "kavya", service: "consultation", status: "COMPLETED", source: "WEB", reason: "Interested in clear aligners",
    planRef: "kar-records",
    clinical: {
      complaint: "Gap between upper front teeth reopening after old braces",
      diagnosis: "Orthodontic relapse; midline diastema 2 mm, mild lower crowding",
      treatment: "Orthodontic records, intraoral scan, 3D simulation reviewed with patient",
    },
    invoice: { items: [{ service: "consultation", description: "Consultation – Dr. Kavya Menon", unitRupees: 400 }, { description: "Intraoral scan & 3D simulation", unitRupees: 1500 }], pay: "PAID", method: "UPI" },
  });
  book(-50, {
    patient: "karthik", doctor: "kavya", service: "clear-aligners", status: "COMPLETED", source: "PORTAL", reason: "Aligner start", planRef: "kar-stage1",
    clinical: {
      complaint: "Start of aligner treatment",
      diagnosis: "Midline diastema with mild spacing",
      treatment: "Attachments bonded on 13, 23, 33, 43; trays 1–6 issued with wear and cleaning instructions",
      nextVisit: "Review in 6 weeks",
      followUpDays: 42,
    },
    invoice: { items: [{ service: "clear-aligners", description: "Clear aligners – stage 1 (upper and lower)", unitRupees: 32500 }], pay: "PARTIAL", method: "UPI" },
  });
  book(-8, {
    patient: "karthik", doctor: "kavya", service: "consultation", dur: 30, status: "COMPLETED", source: "PORTAL", reason: "Aligner review",
    clinical: { complaint: "Aligner review", diagnosis: "Tracking well; diastema reduced to 0.5 mm", treatment: "Fit checked; trays 7–12 issued" },
    invoice: null,
  });
  book(6, { patient: "karthik", doctor: "kavya", service: "clear-aligners", dur: 30, status: "CONFIRMED", source: "PORTAL", reason: "Aligner review" });

  // Others with linked reviews
  book(-13, { patient: "meena", doctor: "narayani", service: "consultation", status: "COMPLETED", source: "WEB", reason: "Routine check-up" });
  book(-5, { patient: "divya", doctor: "narayani", service: "teeth-whitening", status: "COMPLETED", source: "WEB", reason: "Whitening before sister's wedding" });
  book(-3, { patient: "irfan", doctor: "narayani", service: "root-canal-treatment", status: "COMPLETED", source: "PHONE", reason: "Toothache for 3 days" });
  book(-21, { patient: "ishaan", doctor: "kavya", service: "kids-dentistry", status: "COMPLETED", source: "PHONE", reason: "First dental visit" });
  book(-35, { patient: "venkatesh", doctor: "arjun", service: "dental-implants", status: "COMPLETED", source: "PHONE", reason: "Replace missing lower tooth" });
}

// ── Today ──

const TODAY_PLAN: Array<{ patient: PKey; service: string; dur: number; status: AppointmentStatus; prefer: DoctorKey[]; reason: string; source: AppointmentSource }> = [
  { patient: "anitha", service: "tooth-coloured-fillings", dur: 30, status: "COMPLETED", prefer: ["narayani", "kavya"], reason: "Filling on upper tooth", source: "PHONE" },
  { patient: "venkatesh", service: "consultation", dur: 15, status: "COMPLETED", prefer: ["arjun", "narayani"], reason: "Implant review", source: "PHONE" },
  { patient: "sowmya", service: "scaling-polishing", dur: 30, status: "IN_PROGRESS", prefer: ["kavya", "narayani"], reason: "Cleaning", source: "WEB" },
  { patient: "rajesh", service: "consultation", dur: 15, status: "CHECKED_IN", prefer: ["narayani", "arjun"], reason: "Sensitivity on upper right", source: "PORTAL" },
  { patient: "fathima", service: "tooth-coloured-fillings", dur: 30, status: "CHECKED_IN", prefer: ["kavya", "narayani"], reason: "Broken filling", source: "WALK_IN" },
  { patient: "arun", service: "consultation", dur: 15, status: "CONFIRMED", prefer: ["arjun", "narayani"], reason: "Wisdom tooth pain", source: "WEB" },
  { patient: "suresh", service: "crowns-bridges", dur: 30, status: "CONFIRMED", prefer: ["narayani", "arjun"], reason: "Crown fitting", source: "PHONE" },
  { patient: "meena", service: "consultation", dur: 15, status: "CONFIRMED", prefer: ["kavya", "narayani"], reason: "Follow-up", source: "PORTAL" },
];

function planToday() {
  const working = (["narayani", "arjun", "kavya"] as DoctorKey[]).filter((d) => worksOn(d, TODAY, true));
  if (!working.length) return;
  const lastEnd: Record<string, number> = {};
  let token = 0;
  for (const t of TODAY_PLAN) {
    const order = [...t.prefer.filter((d) => working.includes(d)), ...working.filter((d) => !t.prefer.includes(d))];
    let done = false;
    for (const doc of order) {
      const slot = findSlot(TODAY, doc, t.dur, t.patient, "first", lastEnd[doc] ?? 0);
      if (!slot) continue;
      lastEnd[doc] = slot.startMin + t.dur;
      const hasToken = ["COMPLETED", "IN_PROGRESS", "CHECKED_IN"].includes(t.status);
      place(
        { patient: t.patient, doctor: doc, service: t.service, dur: t.dur, status: t.status, source: t.source, reason: t.reason, token: hasToken ? ++token : undefined },
        TODAY,
        slot,
      );
      done = true;
      break;
    }
    if (!done) console.warn(`  ! no room today for ${t.patient}`);
  }
  return token;
}

// ── Filler ──

const FILLER_PATIENTS: PKey[] = ["rajesh", "suresh", "meena", "divya", "irfan", "anitha", "venkatesh", "sowmya", "arun", "fathima"];
const DOCTOR_SERVICES: Record<DoctorKey, string[]> = {
  narayani: [
    "root-canal-treatment", "root-canal-treatment", "root-canal-treatment", "consultation", "consultation", "tooth-coloured-fillings",
    "tooth-coloured-fillings", "scaling-polishing", "crowns-bridges", "crowns-bridges", "re-root-canal-treatment", "teeth-whitening", "smile-design-veneers",
  ],
  arjun: ["consultation", "consultation", "wisdom-tooth-removal", "wisdom-tooth-removal", "dental-implants", "dental-implants", "crowns-bridges", "dentures"],
  kavya: ["consultation", "scaling-polishing", "scaling-polishing", "tooth-coloured-fillings", "braces", "clear-aligners"],
};
const ONCE_ONLY = new Set(["braces", "clear-aligners", "dentures", "smile-design-veneers", "teeth-whitening"]);
const hadService = new Set<string>();

function planFiller() {
  for (let o = -60; o <= 14; o++) {
    if (o === 0) continue;
    const date = addDays(TODAY, o);
    const docs = (["narayani", "arjun", "kavya"] as DoctorKey[]).filter((d) => worksOn(d, date));
    if (!docs.length) continue;
    const count = o < 0 ? pick([0, 1, 1, 2, 2]) : pick([0, 1, 1, 2]);
    for (let i = 0; i < count; i++) {
      const doctor = pick(docs);
      const patient = pick(FILLER_PATIENTS);
      let service = pick(DOCTOR_SERVICES[doctor]);
      if (ONCE_ONLY.has(service) && hadService.has(`${patient}:${service}`)) service = "consultation";
      hadService.add(`${patient}:${service}`);
      const dur = durOf(service);
      const slot = findSlot(date, doctor, dur, patient, "random");
      if (!slot) continue;
      let status: AppointmentStatus;
      let cancelReason: string | undefined;
      if (o < 0) {
        const r = rng();
        status = r < 0.82 ? "COMPLETED" : r < 0.91 ? "NO_SHOW" : "CANCELLED";
        if (status === "CANCELLED") cancelReason = pick(["Patient travelling", "Rescheduled by patient", "Unwell, will call back"]);
      } else {
        status = chance(0.35) ? "REQUESTED" : "CONFIRMED";
      }
      const source = pick<AppointmentSource>(["WEB", "WEB", "PORTAL", "PHONE", "PHONE", "WALK_IN"]);
      place({ patient, doctor, service, dur, status, source: o > 0 && source === "WALK_IN" ? "PHONE" : source, cancelReason, reason: REASONS[service] }, date, slot);
    }
  }
}

const REASONS: Record<string, string> = {
  consultation: "Check-up",
  "root-canal-treatment": "Toothache",
  "re-root-canal-treatment": "Pain in old root canal tooth",
  "tooth-coloured-fillings": "Cavity",
  "scaling-polishing": "Cleaning",
  "crowns-bridges": "Crown",
  "teeth-whitening": "Whitening",
  "smile-design-veneers": "Smile makeover",
  "wisdom-tooth-removal": "Wisdom tooth pain",
  "dental-implants": "Missing tooth",
  dentures: "Loose denture",
  braces: "Crooked teeth",
  "clear-aligners": "Aligners enquiry",
  "kids-dentistry": "Child check-up",
};

// ───────────────────────────── Main ─────────────────────────────

const TABLES = [
  "AuditLog", "Notification", "Counter", "Refund", "Payment", "InvoiceItem", "Invoice", "Document", "StoredFile", "PrescriptionItem",
  "Prescription", "TreatmentPlanItem", "TreatmentPlan", "ToothRecord", "Visit", "Appointment", "Review", "Video", "Faq",
  "Service", "ServiceCategory", "Chair", "DoctorSchedule", "DoctorLeave", "Holiday", "MedicalHistory", "Patient", "Session",
  "PatientAccount", "OtpCode", "Doctor", "User", "WhyUsPoint", "Stat", "GalleryImage", "BlogPost", "Enquiry", "ClinicSettings",
];

async function main() {
  console.log(`Seeding Narayani Dental Clinic demo data (today in IST: ${TODAY})…`);
  await db.$executeRawUnsafe(`TRUNCATE TABLE ${TABLES.map((t) => `"${t}"`).join(", ")} RESTART IDENTITY CASCADE`);

  // ── Settings ──
  await db.clinicSettings.create({ data: CLINIC });

  // ── Staff & doctors ──
  const passwordHash = await bcrypt.hash("Narayani@2026", 12);
  const users: Record<string, string> = {};
  for (const u of STAFF_USERS) {
    const row = await db.user.create({ data: { email: u.email, name: u.name, role: u.role as Role, phone: u.phone, passwordHash, lastLoginAt: daysAgo(1, 10) } });
    users[u.email] = row.id;
  }
  const doctorIds = {} as Record<DoctorKey, string>;
  const doctorNames = {} as Record<DoctorKey, string>;
  for (const d of DOCTORS) {
    const user = await db.user.create({ data: { email: d.email, name: d.userName, role: "DOCTOR", phone: d.phone, passwordHash, lastLoginAt: daysAgo(0, 9) } });
    users[d.email] = user.id;
    const doc = await db.doctor.create({
      data: {
        userId: user.id,
        slug: d.slug,
        title: "Dr.",
        specialization: d.specialization,
        qualifications: d.qualifications,
        experienceYears: d.experienceYears,
        bio: d.bio,
        photoUrl: img(d.photo),
        registrationNo: d.registrationNo,
        consultationFee: d.consultationFee,
        color: d.color,
        order: d.order,
      },
    });
    doctorIds[d.key] = doc.id;
    doctorNames[d.key] = `Dr. ${d.userName}`;
    const sched = SCHEDULES[d.key];
    await db.doctorSchedule.createMany({
      data: Object.entries(sched.days).flatMap(([wd, wins]) =>
        wins.map(([startMin, endMin]) => ({ doctorId: doc.id, weekday: Number(wd), startMin, endMin, slotMinutes: sched.slot })),
      ),
    });
  }
  await db.doctorLeave.create({ data: { doctorId: doctorIds[LEAVE.doctor], fromDate: dateOnly(LEAVE.from), toDate: dateOnly(LEAVE.to), reason: LEAVE.reason } });
  await db.holiday.createMany({ data: HOLIDAYS.map((h) => ({ date: dateOnly(h.date), name: h.name })) });
  const chairIds = {} as Record<ChairName, string>;
  for (const name of CHAIRS) chairIds[name] = (await db.chair.create({ data: { name } })).id;

  // ── Services ──
  const catIds: Record<string, string> = {};
  for (const [i, c] of CATEGORIES.entries()) catIds[c.slug] = (await db.serviceCategory.create({ data: { name: c.name, slug: c.slug, order: i } })).id;
  const serviceIds: Record<string, string> = {};
  for (const [i, s] of SERVICES.entries()) {
    const row = await db.service.create({
      data: {
        name: s.name,
        slug: s.slug,
        categoryId: catIds[s.category],
        tagline: s.tagline,
        description: s.description,
        benefits: s.benefits,
        procedureSteps: s.procedureSteps,
        durationMins: s.durationMins,
        priceFrom: s.priceFrom,
        price: s.price,
        gstPercent: s.gstPercent,
        imageUrl: img(s.image),
        icon: s.icon,
        featured: s.featured ?? false,
        showOnWebsite: s.showOnWebsite ?? true,
        order: i,
      },
    });
    serviceIds[s.slug] = row.id;
  }

  // ── CMS ──
  await db.whyUsPoint.createMany({ data: WHY_US.map((w, order) => ({ ...w, order })) });
  await db.stat.createMany({ data: STATS.map((s, order) => ({ ...s, order })) });
  await db.faq.createMany({
    data: FAQS.map((f, order) => ({ question: f.question, answer: f.answer, serviceId: f.service ? serviceIds[f.service] : null, order })),
  });
  await db.galleryImage.createMany({
    data: GALLERY.map((g, order) => ({ title: g.title, category: g.category, imageUrl: img(g.image, 1200), afterUrl: g.after ? img(g.after, 1200) : null, order, createdAt: daysAgo(90 - order) })),
  });
  await db.video.createMany({
    data: VIDEOS.map((v, order) => ({
      title: v.title,
      description: v.description,
      category: v.category,
      youtubeId: v.youtubeId,
      thumbnailUrl: ytThumb(v.youtubeId),
      durationLabel: v.durationLabel,
      serviceId: v.service ? serviceIds[v.service] : null,
      featured: v.featured ?? false,
      order,
      createdAt: daysAgo(120 - order * 3),
    })),
  });
  for (const b of BLOG_POSTS) {
    const at = daysAgo(b.daysAgo, 9);
    await db.blogPost.create({
      data: { title: b.title, slug: b.slug, excerpt: b.excerpt, content: b.content, coverUrl: img(b.cover, 1200), author: b.author, tags: b.tags, published: true, publishedAt: at, createdAt: at },
    });
  }

  // ── Patients ──
  const accountIds: Record<string, string> = {};
  const patientIds = {} as Record<PKey, string>;
  const patientPhone = {} as Record<PKey, string>;
  const patientName = {} as Record<PKey, string>;
  const year = new Date(Date.now() + IST_OFFSET_MIN * MIN).getUTCFullYear();
  for (const [i, p] of PATIENTS.entries()) {
    if (!accountIds[p.account]) {
      const acct = await db.patientAccount.create({
        data: { phone: p.account, email: p.relation === "Self" ? (p.email ?? null) : null, createdAt: daysAgo(420 - i * 25) },
      });
      accountIds[p.account] = acct.id;
    }
    const created = daysAgo(Math.max(65, 420 - i * 25));
    const row = await db.patient.create({
      data: {
        patientCode: `NDC-${pad(i + 1, 5)}`,
        accountId: accountIds[p.account],
        relation: p.relation,
        firstName: p.firstName,
        lastName: p.lastName,
        phone: p.account,
        email: p.email ?? null,
        dob: new Date(Date.UTC(year - p.age, (i * 5) % 12, 3 + ((i * 7) % 25))),
        gender: p.gender,
        bloodGroup: p.blood ?? null,
        address: p.address,
        city: p.city,
        pincode: p.pincode,
        occupation: p.occupation ?? null,
        emergencyName: p.emergency?.[0] ?? null,
        emergencyPhone: p.emergency?.[1] ?? null,
        referredBy: p.referredBy ?? null,
        registrationComplete: p.complete,
        createdAt: created,
      },
    });
    patientIds[p.key] = row.id;
    patientPhone[p.key] = p.account;
    patientName[p.key] = `${p.firstName} ${p.lastName}`.trim();
    if (p.history) {
      const consentName = p.relation === "Self" ? patientName[p.key] : PATIENTS.find((x) => x.account === p.account && x.relation === "Self")!.firstName + " " + PATIENTS.find((x) => x.account === p.account && x.relation === "Self")!.lastName;
      await db.medicalHistory.create({
        data: {
          patientId: row.id,
          allergies: p.history.allergies ?? null,
          conditions: p.history.conditions ?? [],
          medications: p.history.medications ?? null,
          pastDentalHistory: p.history.past ?? null,
          smoker: p.history.smoker ?? false,
          alcohol: p.history.alcohol ?? false,
          consentSigned: p.complete,
          consentName: p.complete ? consentName : null,
          consentAt: p.complete ? created : null,
        },
      });
    }
  }

  // ── Plan appointments (in memory, collision-free) ──
  planStorylines();
  const tokensToday = planToday() ?? 0;
  planFiller();
  planned.sort((a, b) => istToUtc(a.date, a.startMin).getTime() - istToUtc(b.date, b.startMin).getTime());

  // ── Persist appointments + clinical + billing in chronological order ──
  const counters = { appointment: 0, receipt: 0, prescription: 0, invoice: new Map<number, number>() };
  const frontDesk = users["frontdesk@narayanidental.in"];
  const invoiceRefs: Record<string, { id: string; number: string; patient: PKey; total: number }> = {};
  let cfSeq = 0;
  let paymentCount = 0;
  let invoiceCount = 0;

  for (const a of planned) {
    const startAt = istToUtc(a.date, a.startMin);
    const endAt = new Date(startAt.getTime() + a.dur * MIN);
    const isPast = endAt < NOW || a.status === "COMPLETED";
    const code = `APT-${pad(++counters.appointment, 6)}`;
    const createdAt =
      a.source === "WALK_IN" ? new Date(startAt.getTime() - 20 * MIN) : new Date(Math.min(startAt.getTime() - randInt(1, 6) * DAY, NOW.getTime() - randInt(1, 30) * 3600_000));
    const checkedIn = ["CHECKED_IN", "IN_PROGRESS", "COMPLETED"].includes(a.status);
    const appt = await db.appointment.create({
      data: {
        code,
        patientId: patientIds[a.patient],
        doctorId: doctorIds[a.doctor],
        serviceId: serviceIds[a.service],
        chairId: a.status === "REQUESTED" ? null : chairIds[a.chair],
        startAt,
        endAt,
        status: a.status,
        source: a.source,
        reason: a.reason ?? null,
        tokenNumber: a.token ?? null,
        checkedInAt: checkedIn ? new Date(startAt.getTime() - 10 * MIN) : null,
        completedAt: a.status === "COMPLETED" ? endAt : null,
        cancelReason: a.cancelReason ?? null,
        reminder24Sent: isPast || startAt.getTime() - NOW.getTime() < DAY,
        reminder2Sent: isPast,
        createdAt,
      },
    });
    a.id = appt.id;
    a.code = code;

    if (a.status !== "COMPLETED") continue;

    // Visit + tooth records + prescription
    const clin = a.clinical ?? fillerClinical(a.service, a.patient);
    const older = PATIENTS.find((p) => p.key === a.patient)!.age > 50;
    const visit = await db.visit.create({
      data: {
        patientId: patientIds[a.patient],
        appointmentId: appt.id,
        doctorId: doctorIds[a.doctor],
        date: startAt,
        chiefComplaint: clin.complaint,
        diagnosis: clin.diagnosis,
        treatmentDone: clin.treatment,
        clinicalNotes: clin.notes ?? null,
        bp: PATIENTS.find((p) => p.key === a.patient)!.age < 14 ? null : older ? `${randInt(128, 142)}/${randInt(80, 90)}` : `${randInt(110, 124)}/${randInt(70, 82)}`,
        pulse: String(randInt(68, 88)),
        nextVisitNote: clin.nextVisit ?? null,
        followUpDate: clin.followUpDays ? new Date(startAt.getTime() + clin.followUpDays * DAY) : null,
        createdAt: endAt,
      },
    });
    a.visitId = visit.id;
    if (clin.teeth?.length) {
      await db.toothRecord.createMany({
        data: clin.teeth.map((t) => ({ patientId: patientIds[a.patient], visitId: visit.id, tooth: t.tooth, condition: t.condition, procedure: t.procedure ?? null, notes: t.notes ?? null, createdAt: endAt })),
      });
    }
    if (clin.rx) {
      const rx = RX[clin.rx];
      await db.prescription.create({
        data: {
          code: `RX-${pad(++counters.prescription, 6)}`,
          patientId: patientIds[a.patient],
          visitId: visit.id,
          doctorId: doctorIds[a.doctor],
          advice: rx.advice,
          createdAt: endAt,
          items: { create: rx.items },
        },
      });
    }

    // Invoice
    if (a.invoice === null) continue;
    let plan = a.invoice;
    if (!plan) {
      if (a.service === "consultation" && chance(0.25)) continue; // some reviews are free
      const svc = svcBySlug.get(a.service)!;
      const items: InvoicePlan["items"] =
        a.service === "consultation"
          ? [{ service: "consultation", description: `Consultation – ${doctorNames[a.doctor]}`, unitRupees: DOCTORS.find((d) => d.key === a.doctor)!.consultationFee }]
          : [{ service: a.service }];
      if (a.service === "root-canal-treatment" && chance(0.6)) items.push({ description: "Digital X-ray (IOPA)", unitRupees: 200 });
      const big = svc.price >= 20000;
      const r = rng();
      const pay: InvoicePlan["pay"] = big ? (r < 0.5 ? "PARTIAL" : "PAID") : r < 0.05 ? "ISSUED" : "PAID";
      plan = {
        items,
        pay,
        discountRupees: big && chance(0.4) ? 1000 : 0,
        method: pick<PaymentMethod>(["UPI", "UPI", "UPI", "CASH", "CASH", "CARD", "CASHFREE"]),
        split: big && pay === "PAID",
      };
    }
    const lines = plan.items.map((it) => {
      const svc = it.service ? svcBySlug.get(it.service) : undefined;
      const qty = it.qty ?? 1;
      const unitPrice = rupees(it.unitRupees ?? svc?.price ?? 0);
      return {
        serviceId: it.service ? serviceIds[it.service] : null,
        description: it.description ?? svc?.name ?? "Treatment",
        quantity: qty,
        unitPrice,
        gstPercent: svc?.gstPercent ?? 0,
        amount: qty * unitPrice,
      };
    });
    const subtotal = lines.reduce((s, l) => s + l.amount, 0);
    const discount = Math.min(rupees(plan.discountRupees ?? 0), subtotal);
    const tax = lines.reduce((s, l) => s + Math.round(((l.amount - (subtotal ? (l.amount / subtotal) * discount : 0)) * l.gstPercent) / 100), 0);
    const total = subtotal - discount + tax;
    const issuedAt = new Date(endAt.getTime() + 5 * MIN);
    const invYear = istYear(issuedAt);
    const invSeq = (counters.invoice.get(invYear) ?? 0) + 1;
    counters.invoice.set(invYear, invSeq);
    const number = `${CLINIC.invoicePrefix}-${invYear}-${pad(invSeq, 5)}`;

    // Payments
    const pays: Array<{ amount: number; method: PaymentMethod; status: "SUCCESS" | "FAILED"; paidAt: Date; failure?: string }> = [];
    const method = plan.method ?? "UPI";
    if (plan.pay === "PAID") {
      if (plan.split) {
        const first = Math.round(total / 2 / 100000) * 100000 || Math.round(total / 2);
        pays.push({ amount: first, method: "CASH", status: "SUCCESS", paidAt: issuedAt });
        pays.push({ amount: total - first, method, status: "SUCCESS", paidAt: new Date(issuedAt.getTime() + randInt(3, 10) * DAY) });
      } else {
        pays.push({ amount: total, method, status: "SUCCESS", paidAt: issuedAt });
      }
    } else if (plan.pay === "PARTIAL") {
      const part = Math.max(100000, Math.round((total * 0.4) / 100000) * 100000);
      pays.push({ amount: Math.min(part, total - 100), method, status: "SUCCESS", paidAt: issuedAt });
    }
    if (plan.failedAttempt) pays.push({ amount: total, method: "CASHFREE", status: "FAILED", paidAt: new Date(issuedAt.getTime() + 2 * DAY), failure: "Payment cancelled by user" });
    // Payments dated in the future (e.g. split second instalment) are clamped to now.
    for (const p of pays) if (p.paidAt > NOW) p.paidAt = new Date(NOW.getTime() - 60 * MIN);
    const amountPaid = pays.filter((p) => p.status === "SUCCESS").reduce((s, p) => s + p.amount, 0);
    const status = amountPaid <= 0 ? "ISSUED" : amountPaid >= total ? "PAID" : "PARTIALLY_PAID";

    const inv = await db.invoice.create({
      data: {
        number,
        patientId: patientIds[a.patient],
        appointmentId: appt.id,
        status,
        subtotal,
        discount,
        tax,
        total,
        amountPaid,
        issuedAt,
        dueDate: status === "PAID" ? null : new Date(issuedAt.getTime() + 7 * DAY),
        createdAt: issuedAt,
        items: { create: lines },
      },
    });
    invoiceCount++;
    invoiceRefs[a.code] = { id: inv.id, number, patient: a.patient, total };
    for (const p of pays) {
      const isOnline = p.method === "CASHFREE";
      const seq = isOnline ? ++cfSeq : 0;
      await db.payment.create({
        data: {
          receiptNo: `RCP-${pad(++counters.receipt, 6)}`,
          invoiceId: inv.id,
          patientId: patientIds[a.patient],
          amount: p.amount,
          method: p.method,
          status: p.status,
          cfOrderId: isOnline ? `NDC_SEED_${pad(seq, 5)}` : null,
          cfPaymentId: isOnline && p.status === "SUCCESS" ? String(5_100_000_000 + seq * 7919) : null,
          reference:
            p.method === "UPI" ? `UPI ref ${String(410_000_000_000 + counters.receipt * 104_729)}` : p.method === "CARD" ? `Card ending ${pick(["4242", "1881", "0005", "7316"])}` : null,
          failureReason: p.failure ?? null,
          paidAt: p.status === "SUCCESS" ? p.paidAt : null,
          recordedById: isOnline ? null : frontDesk,
          createdAt: p.paidAt,
        },
      });
      paymentCount++;
    }
  }

  // ── Treatment plans ──
  const ref = (r: string) => planned.find((p) => p.planRef === r);
  const doneAt = (r: string) => {
    const p = ref(r);
    return p ? new Date(istToUtc(p.date, p.startMin).getTime() + p.dur * MIN) : null;
  };
  await db.treatmentPlan.create({
    data: {
      patientId: patientIds.priya,
      doctorId: doctorIds.narayani,
      title: "Root canal and crown on 36",
      notes: "Single-sitting RCT on 36 followed by zirconia crown. Composite filling on 47.",
      status: "IN_PROGRESS",
      createdAt: daysAgo(52),
      items: {
        create: [
          { serviceId: serviceIds["root-canal-treatment"], description: "Root canal treatment", tooth: "36", sitting: 1, cost: rupees(4500), status: "DONE", doneAt: doneAt("priya-rct"), order: 0 },
          { serviceId: serviceIds["tooth-coloured-fillings"], description: "Composite filling", tooth: "47", sitting: 2, cost: rupees(1000), status: "DONE", doneAt: doneAt("priya-fill"), order: 1 },
          { serviceId: serviceIds["crowns-bridges"], description: "Crown preparation and digital scan", tooth: "36", sitting: 3, cost: rupees(6000), status: "DONE", doneAt: doneAt("priya-crown"), order: 2 },
          { serviceId: serviceIds["crowns-bridges"], description: "Zirconia crown cementation", tooth: "36", sitting: 4, cost: 0, status: "SCHEDULED", order: 3 },
        ],
      },
    },
  });
  await db.treatmentPlan.create({
    data: {
      patientId: patientIds.lakshmi,
      doctorId: doctorIds.arjun,
      title: "Implant replacement of 26 and 46",
      notes: "Diabetic (HbA1c 6.8%), physician clearance received. Staged placement two weeks apart; crowns after 3 months of healing.",
      status: "IN_PROGRESS",
      createdAt: daysAgo(58),
      items: {
        create: [
          { description: "CBCT scan and implant planning", sitting: 1, cost: rupees(2500), status: "DONE", doneAt: doneAt("lak-plan"), order: 0 },
          { serviceId: serviceIds["dental-implants"], description: "Implant placement", tooth: "46", sitting: 2, cost: rupees(25000), status: "DONE", doneAt: doneAt("lak-46"), order: 1 },
          { serviceId: serviceIds["dental-implants"], description: "Implant placement", tooth: "26", sitting: 3, cost: rupees(25000), status: "DONE", doneAt: doneAt("lak-26"), order: 2 },
          { serviceId: serviceIds["crowns-bridges"], description: "Impression and zirconia crown on implant", tooth: "46", sitting: 4, cost: rupees(12000), status: "SCHEDULED", order: 3 },
          { serviceId: serviceIds["crowns-bridges"], description: "Impression and zirconia crown on implant", tooth: "26", sitting: 5, cost: rupees(12000), status: "PENDING", order: 4 },
        ],
      },
    },
  });
  await db.treatmentPlan.create({
    data: {
      patientId: patientIds.karthik,
      doctorId: doctorIds.kavya,
      title: "Clear aligner therapy, upper and lower",
      notes: "Relapse after previous braces. Estimated 24 trays per arch over about 10 months, then retainers.",
      status: "IN_PROGRESS",
      createdAt: daysAgo(57),
      items: {
        create: [
          { description: "Orthodontic records, scan and 3D simulation", sitting: 1, cost: rupees(1500), status: "DONE", doneAt: doneAt("kar-records"), order: 0 },
          { serviceId: serviceIds["clear-aligners"], description: "Aligners stage 1 (trays 1–12)", sitting: 2, cost: rupees(32500), status: "DONE", doneAt: doneAt("kar-stage1"), order: 1 },
          { serviceId: serviceIds["clear-aligners"], description: "Aligners stage 2 (trays 13–24)", sitting: 3, cost: rupees(32500), status: "PENDING", order: 2 },
          { description: "Fixed and removable retainers", sitting: 4, cost: 0, status: "PENDING", order: 3 },
        ],
      },
    },
  });

  // ── Reviews ──
  for (const r of REVIEWS) {
    const pk = r.patientKey as PKey | undefined;
    await db.review.create({
      data: {
        patientId: pk ? patientIds[pk] : null,
        authorName: r.author,
        authorMeta: r.meta,
        rating: r.rating,
        title: r.title ?? null,
        text: r.text,
        serviceId: r.service ? serviceIds[r.service] : null,
        source: r.source,
        status: r.status ?? "APPROVED",
        featured: r.featured ?? false,
        verified: r.source === "PORTAL" && !!pk,
        reply: r.reply ?? null,
        createdAt: daysAgo(r.daysAgo, 19),
      },
    });
  }

  // ── Enquiries ──
  for (const e of ENQUIRIES) {
    const at = new Date(NOW.getTime() - e.daysAgo * DAY - 3 * 3600_000);
    await db.enquiry.create({
      data: { name: e.name, phone: e.phone, email: e.email, subject: e.subject, message: e.message, status: e.status, notes: "notes" in e ? e.notes : null, createdAt: at, updatedAt: at },
    });
  }

  // ── Notifications (log rows) ──
  const fmtWhen = (p: Planned) => {
    const h = Math.floor(p.startMin / 60);
    const m = p.startMin % 60;
    const [y, mo, d] = p.date.split("-").map(Number);
    const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][mo - 1];
    return `${d} ${month} ${y}, ${((h + 11) % 12) + 1}:${pad(m, 2)} ${h >= 12 ? "PM" : "AM"}`;
  };
  const upcoming = planned.filter((p) => istToUtc(p.date, p.startMin) > NOW && p.status === "CONFIRMED").slice(0, 3);
  const requested = planned.filter((p) => p.status === "REQUESTED").slice(0, 2);
  const paidRefs = Object.values(invoiceRefs).slice(-3);
  const notif: Array<{ channel: "SMS" | "WHATSAPP"; to: string; template: string; body: string; status?: string; error?: string; patient?: PKey; at: Date }> = [];
  const addr = "Opp. Sabhari Eye Hospital, Hosur";
  for (const p of upcoming)
    notif.push({
      channel: "WHATSAPP", to: patientPhone[p.patient], template: "APPOINTMENT_CONFIRMED", patient: p.patient, at: new Date(NOW.getTime() - randInt(2, 40) * 3600_000),
      body: `Hi ${patientName[p.patient].split(" ")[0]}, your appointment ${p.code} is confirmed for ${fmtWhen(p)} with ${doctorNames[p.doctor]}. Address: ${addr}. – Narayani Dental Clinic`,
    });
  for (const p of requested)
    notif.push({
      channel: "SMS", to: patientPhone[p.patient], template: "APPOINTMENT_REQUESTED", patient: p.patient, at: new Date(NOW.getTime() - randInt(1, 30) * 3600_000),
      body: `Hi ${patientName[p.patient].split(" ")[0]}, we received your appointment request (${p.code}) for ${fmtWhen(p)} – ${svcBySlug.get(p.service)!.name}. We'll confirm shortly. – Narayani Dental Clinic`,
    });
  for (const r of paidRefs)
    notif.push({
      channel: "SMS", to: patientPhone[r.patient], template: "PAYMENT_RECEIVED", patient: r.patient, at: new Date(NOW.getTime() - randInt(1, 72) * 3600_000),
      body: `Payment of ₹${(r.total / 100).toLocaleString("en-IN")} received for invoice ${r.number}. Thank you! – Narayani Dental Clinic`,
    });
  const lakInv = Object.values(invoiceRefs).find((r) => r.patient === "lakshmi" && r.total === rupees(25000));
  notif.push({
    channel: "WHATSAPP", to: patientPhone.lakshmi, template: "PAYMENT_DUE", patient: "lakshmi", at: daysAgo(2, 18),
    body: `Hi Lakshmi, a balance of ₹25,000 is due on invoice ${lakInv?.number ?? "NDC"}. Pay securely online: http://localhost:3000/portal/invoices – Narayani Dental Clinic`,
  });
  notif.push({
    channel: "SMS", to: patientPhone.divya, template: "REVIEW_REQUEST", patient: "divya", at: daysAgo(5, 20),
    body: "Hi Divya, thank you for visiting Narayani Dental Clinic! How was your experience? Share a quick review: http://localhost:3000/portal/review",
  });
  notif.push({
    channel: "SMS", to: patientPhone.arun, template: "REMINDER", patient: "arun", status: "FAILED", error: "DLT template not approved (dev)", at: daysAgo(1, 9),
    body: "Reminder: Arun Kumar, your dental appointment is today. Please arrive 10 mins early. – Narayani Dental Clinic",
  });
  await db.notification.createMany({
    data: notif.slice(0, 10).map((n) => ({
      channel: n.channel, to: n.to, template: n.template, body: n.body, status: n.status ?? "SENT", error: n.error ?? null,
      patientId: n.patient ? patientIds[n.patient] : null, createdAt: n.at,
    })),
  });

  // ── Audit log ──
  const admin = users["admin@narayanidental.in"];
  const accounts = users["accounts@narayanidental.in"];
  const priyaCrown = planned.find((p) => p.planRef === "priya-crown");
  await db.auditLog.createMany({
    data: [
      { userId: admin, actor: "Ramesh Narayanan", action: "settings.update", entity: "ClinicSettings", entityId: "clinic", details: { fields: ["hours", "heroSubtitle"] }, createdAt: daysAgo(30, 18) },
      { userId: admin, actor: "Ramesh Narayanan", action: "service.update", entity: "Service", entityId: serviceIds["teeth-whitening"], details: { price: { from: 5500, to: 6000 } }, createdAt: daysAgo(25, 18) },
      { userId: frontDesk, actor: "Deepa Murugan", action: "patient.create", entity: "Patient", entityId: patientIds.fathima, createdAt: daysAgo(20, 10) },
      { userId: users["dr.narayani@narayanidental.in"], actor: "Narayani Shankar", action: "visit.create", entity: "Visit", entityId: priyaCrown?.visitId ?? null, createdAt: daysAgo(20, 12) },
      { userId: accounts, actor: "Sathish Kumar", action: "invoice.create", entity: "Invoice", entityId: priyaCrown?.code ? (invoiceRefs[priyaCrown.code]?.id ?? null) : null, createdAt: daysAgo(20, 12) },
      { userId: frontDesk, actor: "Deepa Murugan", action: "appointment.update", entity: "Appointment", entityId: planned.find((p) => p.status === "CHECKED_IN")?.id ?? null, details: { status: "CHECKED_IN" }, createdAt: new Date(NOW.getTime() - 30 * MIN) },
    ],
  });

  // ── Counters so future codes continue ──
  const counterRows: Array<{ key: string; value: number }> = [
    { key: "patient", value: PATIENTS.length },
    { key: "appointment", value: counters.appointment },
    { key: "receipt", value: counters.receipt },
    { key: "prescription", value: counters.prescription },
    ...[...counters.invoice.entries()].map(([y, v]) => ({ key: `invoice-${y}`, value: v })),
  ];
  if (!counters.invoice.has(year)) counterRows.push({ key: `invoice-${year}`, value: 0 });
  if (tokensToday) counterRows.push({ key: `token-${TODAY}`, value: tokensToday });
  for (const c of counterRows) await db.counter.upsert({ where: { key: c.key }, create: c, update: { value: c.value } });

  // ── Summary ──
  const byStatus = planned.reduce<Record<string, number>>((acc, p) => ((acc[p.status] = (acc[p.status] ?? 0) + 1), acc), {});
  console.log("Seed complete:");
  console.log(`  staff users ${STAFF_USERS.length + DOCTORS.length}, doctors ${DOCTORS.length}, services ${SERVICES.length}, patients ${PATIENTS.length}`);
  console.log(`  appointments ${planned.length} ${JSON.stringify(byStatus)}`);
  console.log(`  invoices ${invoiceCount}, payments ${paymentCount}, prescriptions ${counters.prescription}`);
  console.log(`  reviews ${REVIEWS.length}, videos ${VIDEOS.length}, blog posts ${BLOG_POSTS.length}, FAQs ${FAQS.length}, gallery ${GALLERY.length}`);
  console.log("  Staff password: Narayani@2026 (admin@, dr.narayani@, dr.arjun@, dr.kavya@, frontdesk@, accounts@narayanidental.in)");
  console.log("  Patient OTP logins: 9876543210 (Priya + family), 9876501234 (Rajesh)");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
