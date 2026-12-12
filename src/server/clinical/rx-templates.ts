/** Pure prescription quick-templates. Doctors review and edit every row before saving. */

export type RxRow = { medicine: string; dosage: string; duration: string; instructions: string };
export type RxTemplate = { key: string; label: string; items: RxRow[]; advice: string };

export const RX_TEMPLATES: RxTemplate[] = [
  {
    key: "post-rct",
    label: "Post-RCT",
    items: [
      { medicine: "Amoxicillin 500 mg", dosage: "1-0-1", duration: "5 days", instructions: "After food" },
      { medicine: "Ibuprofen 400 mg + Paracetamol 325 mg", dosage: "1-0-1", duration: "3 days", instructions: "After food, only if pain" },
      { medicine: "Pantoprazole 40 mg", dosage: "1-0-0", duration: "5 days", instructions: "Before breakfast" },
    ],
    advice: "Avoid chewing hard food on the treated side until the crown is fitted. Mild tenderness for 2–3 days is normal.",
  },
  {
    key: "post-extraction",
    label: "Post-extraction",
    items: [
      { medicine: "Amoxicillin 500 mg", dosage: "1-1-1", duration: "5 days", instructions: "After food" },
      { medicine: "Aceclofenac 100 mg + Paracetamol 325 mg", dosage: "1-0-1", duration: "3 days", instructions: "After food" },
      { medicine: "Chlorhexidine 0.2% mouthwash", dosage: "10 ml twice daily", duration: "7 days", instructions: "Start from the next day; do not dilute" },
    ],
    advice: "Bite on the gauze for 45 minutes. No spitting, rinsing, smoking or hot food for 24 hours. Cold soft food and ice cream are fine today.",
  },
  {
    key: "post-implant",
    label: "Post-implant",
    items: [
      { medicine: "Amoxicillin 500 mg + Clavulanic acid 125 mg", dosage: "1-0-1", duration: "5 days", instructions: "After food" },
      { medicine: "Metronidazole 400 mg", dosage: "1-0-1", duration: "5 days", instructions: "After food; avoid alcohol" },
      { medicine: "Ibuprofen 400 mg", dosage: "1-0-1", duration: "3 days", instructions: "After food" },
      { medicine: "Chlorhexidine 0.12% mouthwash", dosage: "10 ml twice daily", duration: "14 days", instructions: "Start from the next day" },
    ],
    advice: "Apply an ice pack on the cheek for the first 6 hours. Soft diet for one week. Do not disturb the surgical site with the tongue or fingers.",
  },
  {
    key: "gum-infection",
    label: "Gum infection",
    items: [
      { medicine: "Metronidazole 400 mg", dosage: "1-0-1", duration: "5 days", instructions: "After food; avoid alcohol" },
      { medicine: "Amoxicillin 500 mg", dosage: "1-0-1", duration: "5 days", instructions: "After food" },
      { medicine: "Chlorhexidine 0.2% mouthwash", dosage: "10 ml twice daily", duration: "10 days", instructions: "After brushing" },
    ],
    advice: "Warm salt-water rinses 3–4 times a day. Brush gently twice daily with a soft brush and floss once a day.",
  },
];
