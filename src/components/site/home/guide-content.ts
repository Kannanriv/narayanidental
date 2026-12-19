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
    sittingsLabel: "Time",
    hurtsLabel: "Does it hurt?",
    stepLabels: ["The problem", "What we do", "The result"],
    treatmentsLabel: "Treatments",
  },
  tooth: {
    heading: "Inside your *tooth*",
    intro: "Tap any part to see what it does, and what happens when something goes wrong there.",
    naturalLabel: "Natural tooth",
    implantLabel: "Implant",
    partsLabel: "Parts of the tooth",
    hintPhoto: "X-ray scanner: drag it to see the implant inside the bone · tap a number",
    photoAlt: "Cut-away of a molar in the gum and jaw bone, showing enamel, dentine, pulp, root canals, gum and bone",
    photoAltImplant: "Cut-away of a dental implant in the jaw bone: crown, abutment and titanium post",
  },
  compare: {
    eyebrow: "Not sure what you need?",
    heading: "Find the option that *fits you*",
    intro: "Pick your situation. See every honest option side by side, and what life looks like after each one.",
    bestForLabel: "Best for",
    detailOpen: "Compare every detail",
    detailClose: "Hide the full comparison",
    learnMore: "How it works",
    footer: "No two mouths are the same. Your specialist recommends what suits you, with a written estimate.",
    trust: [
      "A written estimate before any treatment",
      "Every option explained by a specialist",
      "Take your time. Decide at home if you like",
    ],
  },
} as const;

export type Concern = {
  id: "pain" | "missing" | "crooked" | "checkup";
  /** Short tab label. */
  label: string;
  /** How the patient would say it. */
  say: string;
  /** One plain line for the card. */
  short: string;
  /** Two short facts shown as chips. */
  sittingsShort: string;
  hurtsShort: string;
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
    short: "Usually decay has reached the nerve. A root canal cleans it out and saves the tooth.",
    sittingsShort: "Usually one sitting",
    hurtsShort: "Numbed first: pressure, not pain",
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
    short: "A gap lets teeth drift and the bone shrink. An implant or bridge fills it and restores your bite.",
    sittingsShort: "Two to four visits",
    hurtsShort: "Numbed first, like a filling",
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
    short: "Teeth can be moved gently at almost any age, with clear aligners or braces.",
    sittingsShort: "Twelve to twenty-four months",
    hurtsShort: "Tender for a few days, then fine",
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
    short: "Finds small problems while they are small, and removes the tartar brushing can't.",
    sittingsShort: "Forty-five minutes, twice a year",
    hurtsShort: "No, at most a little ticklish",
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
  id: "missing" | "infected" | "crooked" | "stained";
  /** Short tab label: the patient's situation. */
  tab: string;
  icon: "Sparkles" | "Zap" | "Smile" | "Sun";
  /** The headline that greets the patient for this situation. Wrap a phrase in *asterisks* for the accent. */
  hook: string;
  title: string;
  options: {
    name: string;
    /** One line on what it is, in plain words. */
    tagline: string;
    /** Who it usually suits. */
    bestFor: string;
    /** Optional factual highlight. At most one per situation. */
    badge?: string;
    hints: string[];
  }[];
  /** The full side-by-side detail. The first three rows also show on the option cards. */
  rows: { label: string; values: string[] }[];
};

export const COMPARISONS: Comparison[] = [
  {
    id: "missing",
    tab: "Missing tooth",
    icon: "Sparkles",
    hook: "Lost a tooth? *Smile and chew* with confidence again.",
    title: "Implant, bridge or denture?",
    options: [
      {
        name: "Implant",
        tagline: "A new root and tooth that stands on its own.",
        bestFor: "One or more missing teeth, with healthy gums and enough bone.",
        badge: "Closest to a natural tooth",
        hints: ["dental-implant", "implant"],
      },
      {
        name: "Bridge",
        tagline: "A fixed tooth held by the teeth either side of the gap.",
        bestFor: "When the teeth beside the gap already need crowns.",
        hints: ["bridge"],
      },
      {
        name: "Removable denture",
        tagline: "A plate that replaces one tooth or many, and comes out to clean.",
        bestFor: "Several missing teeth, or when surgery isn't right for you.",
        hints: ["denture"],
      },
    ],
    rows: [
      {
        label: "How long it lasts",
        values: ["Many years, often decades, with good care", "Usually ten to fifteen years with good care", "Usually five to eight years before it needs remaking"],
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
        label: "Effect on neighbouring teeth",
        values: ["None. It stands on its own", "The teeth either side are shaped to hold it", "Clasps rest on nearby teeth"],
      },
      {
        label: "Care",
        values: ["Brush and floss as normal", "Brush, and clean under it with a floss threader", "Take it out to clean it every day"],
      },
    ],
  },
  {
    id: "infected",
    tab: "Infected tooth",
    icon: "Zap",
    hook: "Toothache keeping you up? Your tooth can *very often be saved.*",
    title: "Save the tooth or remove it?",
    options: [
      {
        name: "Save it: root canal and crown",
        tagline: "Clean out the infection, seal the tooth and keep it.",
        bestFor: "Most infected teeth with enough healthy tooth left.",
        badge: "Keeps your own tooth",
        hints: ["root-canal", "root canal"],
      },
      {
        name: "Remove it",
        tagline: "Take the tooth out, then plan how to fill the gap.",
        bestFor: "A tooth cracked below the gum or too broken to rebuild.",
        hints: ["extraction"],
      },
    ],
    rows: [
      {
        label: "How long it lasts",
        values: ["A saved tooth can last a lifetime with good care", "The tooth is gone, and the gap needs replacing to protect your bite"],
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
        label: "Effect on neighbouring teeth",
        values: ["None. Your own tooth stays in place", "Neighbouring teeth slowly drift into the gap"],
      },
      {
        label: "Care",
        values: ["Brush and floss as normal", "Gentle care while the socket heals, then care for the replacement"],
      },
    ],
  },
  {
    id: "crooked",
    tab: "Crooked teeth",
    icon: "Smile",
    hook: "Straighter teeth, *at any age.*",
    title: "Clear aligners or braces?",
    options: [
      {
        name: "Clear aligners",
        tagline: "Clear, removable trays that move your teeth step by step.",
        bestFor: "Teens and adults with mild to moderate crowding or gaps.",
        badge: "Barely noticeable",
        hints: ["clear-aligner", "aligner"],
      },
      {
        name: "Braces",
        tagline: "Fixed brackets that can handle almost any bite.",
        bestFor: "Complex bites, and children who may forget to wear trays.",
        hints: ["braces", "brace"],
      },
    ],
    rows: [
      {
        label: "How it looks",
        values: ["Clear trays that most people won't notice", "Visible brackets. Tooth-coloured ones blend in more"],
      },
      {
        label: "Treatment time",
        values: ["Usually twelve to eighteen months", "Usually eighteen to twenty-four months"],
      },
      {
        label: "Visits",
        values: ["A short review every six to eight weeks", "An adjustment every four to six weeks"],
      },
      {
        label: "Eating",
        values: ["Take the trays out and eat what you like", "Avoid hard and sticky food"],
      },
      {
        label: "Care",
        values: ["Wear them twenty to twenty-two hours a day and clean them daily", "Brush carefully around the brackets"],
      },
    ],
  },
  {
    id: "stained",
    tab: "Stained teeth",
    icon: "Sun",
    hook: "A brighter smile, *often in one visit.*",
    title: "Cleaning, whitening or veneers?",
    options: [
      {
        name: "Scaling & polishing",
        tagline: "A deep professional clean that lifts surface stains.",
        bestFor: "Tea, coffee and tobacco stains, and hardened tartar.",
        hints: ["scaling", "clean"],
      },
      {
        name: "Teeth whitening",
        tagline: "Lightens the natural colour of your teeth.",
        bestFor: "Healthy teeth that have yellowed over the years.",
        badge: "No drilling",
        hints: ["teeth-whitening", "whitening"],
      },
      {
        name: "Veneers",
        tagline: "Thin porcelain shells that reshape the front of your smile.",
        bestFor: "Chips, small gaps and stains that whitening can't fix.",
        hints: ["veneer", "smile-design"],
      },
    ],
    rows: [
      {
        label: "What it changes",
        values: ["Removes surface stains and tartar", "Lightens your teeth by several shades", "Colour, shape and small gaps"],
      },
      {
        label: "Sittings",
        values: ["One visit of about forty-five minutes", "One or two visits", "Usually two or three visits"],
      },
      {
        label: "How long it lasts",
        values: ["Until stains build up again. Most people come back every six months", "Often one to three years, longer if you cut down on tea, coffee and tobacco", "Often ten years or more with good care"],
      },
      {
        label: "Effect on your teeth",
        values: ["None. Gentle cleaning only", "None to the tooth itself. Teeth may feel sensitive for a day or two", "A thin layer of enamel is usually shaped first"],
      },
      {
        label: "Care",
        values: ["Brush and floss as normal", "Avoid strongly coloured food and drink for two days", "Brush and floss as normal, and avoid biting very hard things"],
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
