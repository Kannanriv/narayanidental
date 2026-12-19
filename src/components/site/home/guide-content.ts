/**
 * Every visible sentence of the home page's Dental Guide sections lives here:
 * the symptom guide, the tooth explorer, the treatment comparisons and the visit steps.
 * The clinic can edit this text without touching any component.
 *
 * House rules for this copy: plain words, honest and conservative ("usually", "with good care"),
 * never promise an outcome, and never mention money, offers or finance. A unit test checks the last one.
 *
 * `hints` match website services by slug or name (see pickService). If the clinic renames or hides
 * a service, the guide simply drops that option and the "Talk to a specialist" button falls back to /book.
 */

export const GUIDE_CTA = "Talk to a specialist";

/** Headings and labels around the three interactive sections. Wrap a word in *asterisks* for the italic accent. */
export const GUIDE_COPY = {
  estimateNote: "Every plan comes with a written estimate before treatment.",
  symptoms: {
    heading: "What brings you *in?*",
    intro: "Choose what you're feeling. We'll explain what's usually going on, your options and what treatment is really like.",
    happeningLabel: "What's usually happening",
    optionsLabel: "Your options",
    perSitting: "per sitting",
    sittingsLabel: "How many sittings?",
    hurtsLabel: "Does it hurt?",
  },
  tooth: {
    heading: "Inside your *tooth*",
    intro: "Tap any part to see what it does, and what happens when something goes wrong there.",
    naturalLabel: "Natural tooth",
    implantLabel: "Implant",
    partsLabel: "Parts of the tooth",
    hint3d: "Drag to turn · tap any part",
    hint3dTouch: "Tap any part to learn about it",
    hintPhoto: "Tap a number to learn about that part",
    photoAlt: "Cut-away of a molar in the gum and jaw bone, showing enamel, dentine, pulp, root canals, gum and bone",
    scene3dNatural: "3D cut-away of a molar showing enamel, dentine, pulp, root canals, gum and jaw bone",
    scene3dImplant: "3D cut-away of a dental implant: crown, abutment and titanium post in the jaw bone",
  },
  compare: {
    heading: "Compare your *options*",
    intro: "Honest trade-offs, side by side. Your specialist will recommend what suits your mouth.",
    footer: "No two mouths are the same. Your specialist recommends what suits you, with a written estimate.",
  },
} as const;

export type Concern = {
  id: "pain" | "missing" | "crooked" | "checkup";
  /** Short tab label. */
  label: string;
  /** How the patient would say it. */
  say: string;
  happening: string;
  sittings: string;
  hurts: string;
  /** One hint group per option chip; the first group is the main booking target. */
  hints: string[][];
  fallback: string;
  icon: "Zap" | "Sparkles" | "Smile" | "Stethoscope";
};

export const CONCERNS: Concern[] = [
  {
    id: "pain",
    label: "Tooth pain",
    say: "My tooth hurts",
    happening:
      "Throbbing pain, pain at night or a tooth that reacts to hot and cold usually means decay has reached the soft pulp inside the tooth. The pulp can be cleaned out and sealed, so the tooth itself can very often be saved.",
    sittings: "Most root canals here are finished in one sitting. A badly infected tooth may need two.",
    hurts:
      "The tooth is numbed first, so you feel pressure, not pain. Mild soreness for a day or two afterwards is normal and settles with ordinary painkillers.",
    hints: [["root-canal", "root canal"], ["filling"], ["crown"]],
    fallback: "Root canal treatment",
    icon: "Zap",
  },
  {
    id: "missing",
    label: "Missing tooth",
    say: "I've lost a tooth",
    happening:
      "A gap is more than a look. Neighbouring teeth slowly drift into it and the bone underneath shrinks over time. Replacing the tooth protects your bite and makes chewing comfortable again.",
    sittings:
      "An implant is placed in one short procedure, then the bone takes about three months to heal around it before the crown is fixed. A bridge or denture takes two to four visits.",
    hurts:
      "Implant placement is done under local anaesthetic and most people say it was easier than a tooth removal. Expect some swelling for a few days.",
    hints: [["dental-implant", "implant"], ["bridge"], ["denture"]],
    fallback: "Dental implants",
    icon: "Sparkles",
  },
  {
    id: "crooked",
    label: "Crooked teeth",
    say: "My teeth are crooked",
    happening:
      "Crowding, gaps or a bite that doesn't meet properly can make teeth harder to clean and wear them unevenly. Teeth can be moved gently at almost any age, not only in children.",
    sittings:
      "Treatment usually runs for twelve to twenty-four months, with a short review visit every four to eight weeks.",
    hurts:
      "Teeth feel tender for a few days after each adjustment or new set of aligners. Most people get used to it quickly.",
    hints: [["clear-aligner", "aligner"], ["braces", "brace"]],
    fallback: "Braces and aligners",
    icon: "Smile",
  },
  {
    id: "checkup",
    label: "Check-up",
    say: "I'm due a check-up",
    happening:
      "A check-up finds small problems while they are still small: early decay, gum inflammation and worn fillings. A professional clean removes the hardened tartar that brushing can't.",
    sittings: "One visit of about forty-five minutes. Most people come back every six months.",
    hurts:
      "No. Cleaning can feel ticklish or a little sensitive if your gums are inflamed, and we can numb sensitive areas on request.",
    hints: [["scaling", "clean"], ["filling"], ["kids"]],
    fallback: "Check-up and cleaning",
    icon: "Stethoscope",
  },
];

export type ToothLayer = {
  id: "enamel" | "dentine" | "pulp" | "canals" | "gum" | "bone";
  name: string;
  text: string;
  link?: { label: string; hints: string[] };
};

export const TOOTH_LAYERS: ToothLayer[] = [
  {
    id: "enamel",
    name: "Enamel",
    text: "The hard, glassy outer shell, and the hardest substance in your body. Once decay breaks through it, a filling stops the damage spreading.",
    link: { label: "About fillings", hints: ["filling"] },
  },
  {
    id: "dentine",
    name: "Dentine",
    text: "The layer under the enamel. It has tiny tubes that lead towards the nerve, which is why exposed dentine feels sensitive to cold.",
  },
  {
    id: "pulp",
    name: "Pulp",
    text: "The soft centre with the nerve and blood supply. When decay or a crack lets bacteria reach it, it becomes inflamed: that is the deep, throbbing toothache.",
    link: { label: "How a root canal helps", hints: ["root-canal", "root canal"] },
  },
  {
    id: "canals",
    name: "Root canals",
    text: "Narrow channels that carry the pulp down each root. In a root canal treatment they are cleaned, shaped and sealed so infection can't return.",
    link: { label: "Root canal treatment", hints: ["root-canal", "root canal"] },
  },
  {
    id: "gum",
    name: "Gum",
    text: "Healthy gums fit snugly around the tooth. Bleeding when you brush is an early sign of gum disease, which a professional clean usually reverses.",
    link: { label: "Scaling and polishing", hints: ["scaling", "clean"] },
  },
  {
    id: "bone",
    name: "Jaw bone",
    text: "The bone that holds each root in place. After a tooth is lost this bone slowly shrinks, which is one reason to replace a missing tooth.",
  },
];

export type ImplantPart = { id: "crown" | "abutment" | "post"; name: string; text: string };

export const IMPLANT_PARTS: ImplantPart[] = [
  {
    id: "crown",
    name: "Crown",
    text: "The visible tooth, made to match the shade and shape of your own teeth. You brush and floss it like a natural tooth.",
  },
  {
    id: "abutment",
    name: "Abutment",
    text: "A small connector that joins the crown to the implant post, just at the gum line.",
  },
  {
    id: "post",
    name: "Implant post",
    text: "A titanium screw that sits in the jaw bone where the root used to be. The bone grows tightly around it over a few months, which is what makes it so stable.",
  },
];

export type Comparison = {
  id: "missing" | "infected";
  tab: string;
  title: string;
  options: { name: string; hints: string[] }[];
  rows: { label: string; values: string[] }[];
};

export const COMPARISONS: Comparison[] = [
  {
    id: "missing",
    tab: "Replacing a missing tooth",
    title: "Implant, bridge or denture?",
    options: [
      { name: "Implant", hints: ["dental-implant", "implant"] },
      { name: "Bridge", hints: ["bridge"] },
      { name: "Removable denture", hints: ["denture"] },
    ],
    rows: [
      {
        label: "How long it lasts",
        values: ["Many years, often decades, with good care", "Usually ten to fifteen years with good care", "Usually five to eight years before it needs remaking"],
      },
      {
        label: "Effect on neighbouring teeth",
        values: ["None. It stands on its own", "The teeth either side are shaped to hold it", "Clasps rest on nearby teeth"],
      },
      {
        label: "Sittings",
        values: ["One procedure, then a crown after about three months of healing", "Two or three visits over two to three weeks", "Three or four visits over a few weeks"],
      },
      {
        label: "How it feels",
        values: ["Fixed, and closest to a natural tooth", "Fixed and comfortable", "Removable. Takes a few weeks to get used to"],
      },
      {
        label: "Care",
        values: ["Brush and floss as normal", "Brush, and clean under it with a floss threader", "Take it out to clean it every day"],
      },
    ],
  },
  {
    id: "infected",
    tab: "A badly infected tooth",
    title: "Save the tooth or remove it?",
    options: [
      { name: "Save it: root canal and crown", hints: ["root-canal", "root canal"] },
      { name: "Remove it", hints: ["extraction"] },
    ],
    rows: [
      {
        label: "How long it lasts",
        values: ["A saved tooth can last a lifetime with good care", "The tooth is gone, and the gap needs replacing to protect your bite"],
      },
      {
        label: "Effect on neighbouring teeth",
        values: ["None. Your own tooth stays in place", "Neighbouring teeth slowly drift into the gap"],
      },
      {
        label: "Sittings",
        values: ["Usually one sitting, then a crown a week or two later", "One visit, plus later visits for an implant, bridge or denture"],
      },
      {
        label: "How it feels",
        values: ["Your natural tooth, with normal biting feel", "Quick relief, but a gap until it is replaced"],
      },
      {
        label: "Care",
        values: ["Brush and floss as normal", "Gentle care while the socket heals, then care for the replacement"],
      },
    ],
  },
];

export const VISIT_STEPS: { title: string; text: string }[] = [
  { title: "Book a time", text: "Pick a slot online in about a minute, or call us. We confirm by SMS." },
  { title: "Examination and X-ray", text: "Your dentist checks every tooth and takes a digital X-ray if it's needed." },
  {
    title: "A written plan and estimate",
    text: "You get your options, the number of sittings and the cost in writing before anything starts. There's no pressure to decide on the day.",
  },
  { title: "Treatment", text: "Treatment at a pace that suits you, with numbing first and a pause whenever you ask for one." },
  { title: "Follow-up and reminders", text: "We check how you are healing and remind you of every next sitting and check-up." },
];
