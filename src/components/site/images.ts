/** Curated photography (verified Unsplash ids) used when the CMS has no image of its own. */
export const PHOTO = {
  clinicA: "1629909615184-74f495363b67",
  clinicB: "1629909613654-28e377c37b09",
  clinicC: "1445527815219-ecbfec67492e",
  clinicD: "1598256989800-fe5f95da9787",
  dentistPatient: "1606811841689-23dfddce3e95",
  dentistPatientB: "1588776814546-daab30f310ce",
  closeUp: "1606811971618-4486d14f3f99",
  chairside: "1606265752439-1f18756aa5fc",
  loupes: "1588776813677-77aaf5595b83",
  xray: "1588776814546-1ffcf47267a5",
  scan: "1600170311833-c2cf5280ce49",
  implant: "1593022356769-11f762e25ed9",
  aligner: "1609840114035-3c981b782dfe",
  appliance: "1468493858157-0da44aaf1d13",
  oralCare: "1607613009820-a29f7bb81c04",
  surgery: "1551601651-2a8555f1a136",
  doctorMale: "1612349317150-e413f6a5b16d",
  doctorFemale: "1614608682850-e0d6ed316d47",
  doctorMaleScrubs: "1622253692010-333f2da6031d",
  doctorFemaleScrubs: "1594824476967-48c8b964273f",
  smileA: "1494790108377-be9c29b29330",
  smileB: "1507003211169-0a1dd7228f2d",
  smileC: "1500648767791-00dcc994a43e",
} as const;

export function unsplash(id: string, w = 1200) {
  return `https://images.unsplash.com/photo-${id}?w=${w}&q=80&auto=format&fit=crop`;
}

/** Fallback image for a service by keyword in its slug/name. */
export function serviceFallbackImage(s: { slug: string; name: string }) {
  const k = `${s.slug} ${s.name}`.toLowerCase();
  if (/root|rct|endo/.test(k)) return unsplash(PHOTO.xray);
  if (/implant/.test(k)) return unsplash(PHOTO.implant);
  if (/align|brace|ortho/.test(k)) return unsplash(PHOTO.aligner);
  if (/denture|appliance/.test(k)) return unsplash(PHOTO.appliance);
  if (/crown|bridge|cap/.test(k)) return unsplash(PHOTO.closeUp);
  if (/whiten|smile|veneer|cosmetic/.test(k)) return unsplash(PHOTO.smileA);
  if (/scal|clean|check|consult|gum/.test(k)) return unsplash(PHOTO.oralCare);
  if (/extract|surg|wisdom/.test(k)) return unsplash(PHOTO.surgery);
  if (/kid|child|pedia/.test(k)) return unsplash(PHOTO.chairside);
  return unsplash(PHOTO.dentistPatientB);
}

/** next/image can optimise these hosts; anything else (e.g. /api/files uploads) is served as-is. */
export function isOptimizable(src: string) {
  return src.startsWith("https://images.unsplash.com/") || src.startsWith("https://i.ytimg.com/");
}
