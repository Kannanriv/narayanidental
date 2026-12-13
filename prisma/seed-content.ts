/**
 * Marketing / CMS content for the demo seed. Plain data only — imported by prisma/seed.ts.
 * All people, reviews and numbers here are fictional demo data.
 */

export const img = (id: string, w = 800) => `https://images.unsplash.com/photo-${id}?w=${w}&q=80&auto=format&fit=crop`;
export const ytThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

// ───────────────────────────── Clinic settings ─────────────────────────────

export const CLINIC = {
  id: "clinic",
  name: "Narayani Dental Clinic",
  tagline: "Root Canal & Implant Foundation",
  phone: "+91 98765 43210",
  altPhone: null,
  whatsapp: "919876543210",
  email: "care@narayanidental.in",
  addressLine: "Bagalur Road",
  landmark: "Opposite Sabhari Eye Hospital",
  city: "Hosur",
  state: "Tamil Nadu",
  pincode: "635109",
  mapEmbedUrl: "https://www.google.com/maps?q=Sabhari+Eye+Hospital+Hosur&output=embed",
  mapLink: "https://www.google.com/maps/search/?api=1&query=Sabhari+Eye+Hospital+Hosur",
  latitude: null,
  longitude: null,
  hours: [
    { day: "Monday – Saturday", time: "9:30 AM – 1:30 PM, 4:30 PM – 8:30 PM" },
    { day: "Sunday", time: "10:00 AM – 1:00 PM" },
  ],
  heroTitle: "Painless root canals and implants, *done right* in Hosur",
  heroSubtitle:
    "Specialist endodontists and implant surgeons under one roof, with 3D scans, gentle anaesthesia and a written estimate before we begin. Most root canals finish in a single sitting.",
  heroImageUrl: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=2000&h=1250&fit=crop&crop=focalpoint&fp-x=0.47&fp-y=0.385&fp-z=2.6&q=80&auto=format",
  aboutTitle: "A specialist clinic that still feels like your family dentist",
  aboutText: [
    "Narayani Dental Clinic started in 2011 with one chair and one promise from Dr. Narayani Shankar: save the tooth whenever it can be saved, and never let a patient leave confused about what was done or what it cost.",
    "Fifteen years on, we have grown into a three-chair practice opposite Sabhari Eye Hospital, with dedicated suites for root canal treatment and implant surgery. Our specialists in endodontics, implantology and orthodontics work together, so a patient with a cracked molar, a missing tooth and a crooked smile gets one joined-up plan instead of three opinions.",
    "We invest in the things you cannot see but will feel: rotary files and apex locators that make root canals faster and more comfortable, 3D CBCT planning that makes implants predictable, and Class B sterilisation for every instrument, every time.",
    "Most of our patients come to us through a neighbour, a colleague or a relative. We would like to keep it that way, one honest consultation at a time.",
  ].join("\n\n"),
  aboutImageUrl: img("1588776813677-77aaf5595b83", 1200),
  googleReviewUrl: "https://www.google.com/search?q=Narayani+Dental+Clinic+Hosur",
  facebookUrl: "https://www.facebook.com/narayanidentalhosur",
  instagramUrl: "https://www.instagram.com/narayanidentalhosur",
  youtubeUrl: "https://www.youtube.com/@narayanidentalhosur",
  gstin: null,
  bookingAdvance: 0,
  invoicePrefix: "NDC",
};

// ───────────────────────────── Doctors ─────────────────────────────

export type DoctorKey = "narayani" | "arjun" | "kavya";

export const DOCTORS: Array<{
  key: DoctorKey;
  email: string;
  userName: string;
  phone: string;
  slug: string;
  specialization: string;
  qualifications: string;
  experienceYears: number;
  bio: string;
  photo: string;
  registrationNo: string;
  consultationFee: number;
  color: string;
  order: number;
}> = [
  {
    key: "narayani",
    email: "dr.narayani@narayanidental.in",
    userName: "Narayani Shankar",
    phone: "9876500001",
    slug: "dr-narayani-shankar",
    specialization: "Founder & Chief Endodontist",
    qualifications: "BDS, MDS – Conservative Dentistry & Endodontics",
    experienceYears: 15,
    bio: [
      "Dr. Narayani Shankar founded the clinic in 2011 after her postgraduate training in conservative dentistry and endodontics. She has personally completed more than 2,500 root canal treatments, many of them on teeth that patients had been told to extract. Her work centres on single-sitting root canals with rotary instruments, retreatment of failed root canals, and conservative restorations that keep as much natural tooth as possible.",
      "Patients describe her as unhurried and straightforward. She explains every X-ray on the screen, gives you the options with their honest costs, and is known for numbing so carefully that anxious patients often fall asleep in the chair. Outside the clinic she runs free dental screening camps in schools around Hosur and Krishnagiri.",
    ].join("\n\n"),
    photo: "1614608682850-e0d6ed316d47",
    registrationNo: "TNDC-10482",
    consultationFee: 500,
    color: "#2d3e61",
    order: 0,
  },
  {
    key: "arjun",
    email: "dr.arjun@narayanidental.in",
    userName: "Arjun Prakash",
    phone: "9876500002",
    slug: "dr-arjun-prakash",
    specialization: "Implantologist & Oral Surgeon",
    qualifications: "BDS, MDS – Oral & Maxillofacial Surgery, Fellowship in Implantology",
    experienceYears: 11,
    bio: [
      "Dr. Arjun Prakash leads the implant and oral surgery suite. After his MDS in oral and maxillofacial surgery he completed a fellowship in implantology and has since placed more than 800 implants, from single-tooth replacements to full-arch All-on-4 rehabilitations. Every implant he places is planned on a 3D CBCT scan, so the position, length and angle are decided before the first incision.",
      "He also handles impacted wisdom teeth, minor jaw surgery and bone grafting. Patients appreciate that he walks them through the healing timeline in plain terms, including what a realistic recovery week looks like, and that he is reachable on WhatsApp after surgery. He is especially careful with diabetic and older patients, coordinating with their physicians before any procedure.",
    ].join("\n\n"),
    photo: "1612349317150-e413f6a5b16d",
    registrationNo: "TNDC-17315",
    consultationFee: 500,
    color: "#c2410c",
    order: 1,
  },
  {
    key: "kavya",
    email: "dr.kavya@narayanidental.in",
    userName: "Kavya Menon",
    phone: "9876500003",
    slug: "dr-kavya-menon",
    specialization: "Orthodontist & Children's Dentist",
    qualifications: "BDS, MDS – Orthodontics & Dentofacial Orthopaedics",
    experienceYears: 8,
    bio: [
      "Dr. Kavya Menon looks after straightening teeth for children, teenagers and adults, using both traditional braces and clear aligners. She plans every aligner case digitally, so you can see a simulation of your finished smile before you commit, and she is careful to recommend braces instead when they will genuinely do a better job.",
      "She also runs the clinic's children's dentistry sessions. Her approach with young patients is tell, show, then do: children handle the mirror and the water spray first, and nothing happens until they are comfortable. Parents often book their own check-ups with her after seeing how calmly their child came out of the chair.",
    ].join("\n\n"),
    photo: "1594824476967-48c8b964273f",
    registrationNo: "TNDC-23097",
    consultationFee: 400,
    color: "#7c3aed",
    order: 2,
  },
];

export const STAFF_USERS = [
  { email: "admin@narayanidental.in", name: "Ramesh Narayanan", role: "ADMIN" as const, phone: "9876500010" },
  { email: "frontdesk@narayanidental.in", name: "Deepa Murugan", role: "RECEPTIONIST" as const, phone: "9876500011" },
  { email: "accounts@narayanidental.in", name: "Sathish Kumar", role: "ACCOUNTANT" as const, phone: "9876500012" },
];

// ───────────────────────────── Services ─────────────────────────────

export const CATEGORIES = [
  { slug: "root-canal-endodontics", name: "Root canal & endodontics" },
  { slug: "implants-replacement", name: "Implants & replacement" },
  { slug: "orthodontics", name: "Orthodontics" },
  { slug: "cosmetic-dentistry", name: "Cosmetic dentistry" },
  { slug: "preventive-general", name: "Preventive & general" },
  { slug: "childrens-dentistry", name: "Children's dentistry" },
];

export type ServiceSeed = {
  slug: string;
  name: string;
  category: string;
  tagline: string;
  description: string;
  benefits: string[];
  procedureSteps: string[];
  durationMins: number;
  priceFrom: number;
  price: number;
  gstPercent: number;
  image: string;
  icon: string;
  featured?: boolean;
  showOnWebsite?: boolean;
};

const p = (...paras: string[]) => paras.join("\n\n");

export const SERVICES: ServiceSeed[] = [
  {
    slug: "consultation",
    name: "Consultation & check-up",
    category: "preventive-general",
    tagline: "A thorough examination, X-rays if needed, and a clear plan.",
    description: p(
      "A full examination of your teeth, gums and bite with a specialist, including digital X-rays where needed.",
      "You leave with a written summary of what we found and what, if anything, needs doing.",
    ),
    benefits: ["Specialist examination", "Digital X-rays when needed", "Written treatment estimate", "No pressure to proceed"],
    procedureSteps: ["Medical history review", "Examination of teeth and gums", "X-rays if required", "Discussion of options and costs"],
    durationMins: 30,
    priceFrom: 300,
    price: 300,
    gstPercent: 0,
    image: "1629909613654-28e377c37b09",
    icon: "Stethoscope",
    showOnWebsite: false,
  },
  {
    slug: "root-canal-treatment",
    name: "Root canal treatment (single sitting)",
    category: "root-canal-endodontics",
    tagline: "Save the tooth, stop the pain, usually in one visit.",
    description: p(
      "A root canal removes the infected or inflamed nerve from inside a tooth, cleans and shapes the canals, and seals them so bacteria cannot get back in. Done well, it relieves the throbbing pain of an infected tooth and lets you keep your natural tooth for decades.",
      "At Narayani, root canals are done by an endodontist using rotary nickel-titanium files, an electronic apex locator and magnification. That combination lets us clean every canal to its full length accurately, which is why most of our root canals are completed in a single sitting of about 60 to 90 minutes.",
      "If the tooth is badly infected or swollen, we may place medicine inside and finish in a second short visit. Back teeth usually need a crown afterwards to protect them from cracking, and we will tell you upfront if yours does.",
    ),
    benefits: [
      "Keeps your natural tooth instead of extracting it",
      "Most cases completed in a single sitting",
      "Computer-controlled anaesthesia for a genuinely comfortable procedure",
      "Rotary files and apex locator for precise, predictable cleaning",
      "Digital X-ray before and after so you can see the result",
    ],
    procedureSteps: [
      "Digital X-ray and diagnosis to confirm the tooth can be saved",
      "Numbing gel followed by gentle local anaesthesia",
      "Rubber dam placed to keep the tooth clean and dry",
      "Canals cleaned and shaped with rotary files, length checked with an apex locator",
      "Canals sealed with gutta-percha and the tooth restored with a filling",
      "Crown recommended for back teeth to protect against fracture",
    ],
    durationMins: 90,
    priceFrom: 4500,
    price: 4500,
    gstPercent: 0,
    image: "1606811971618-4486d14f3f99",
    icon: "Microscope",
    featured: true,
  },
  {
    slug: "re-root-canal-treatment",
    name: "Re-root canal treatment",
    category: "root-canal-endodontics",
    tagline: "A second chance for a tooth whose earlier root canal has failed.",
    description: p(
      "Sometimes a tooth that had a root canal years ago starts hurting again, or an X-ray shows infection at the root tip. This usually happens because a canal was missed, not cleaned to its full length, or the seal has leaked.",
      "Retreatment means carefully removing the old filling material, finding and cleaning any canals that were missed, and resealing the tooth. It is more demanding than a first root canal, which is why it is one of Dr. Narayani's specialities. In many cases it saves a tooth that would otherwise need an implant.",
    ),
    benefits: [
      "Often saves a tooth you were told to remove",
      "Specialist-led, with magnification to locate missed canals",
      "Far less expensive than an extraction and implant",
      "Clear prognosis explained before we start",
    ],
    procedureSteps: [
      "X-ray assessment of the old root canal and any infection",
      "Removal of the existing crown or filling if required",
      "Old root filling material removed from the canals",
      "Missed canals located and all canals cleaned and disinfected",
      "Canals resealed and tooth restored, with review X-ray at follow-up",
    ],
    durationMins: 90,
    priceFrom: 6500,
    price: 6500,
    gstPercent: 0,
    image: "1588776814546-1ffcf47267a5",
    icon: "ScanLine",
  },
  {
    slug: "dental-implants",
    name: "Dental implants",
    category: "implants-replacement",
    tagline: "A fixed tooth that looks, feels and chews like your own.",
    description: p(
      "A dental implant is a small titanium post placed in the jawbone where a tooth is missing. Once the bone bonds to it, it supports a crown that looks and works like a natural tooth. Unlike a bridge, it does not need the neighbouring teeth to be cut down.",
      "Every implant at our clinic is planned on a 3D CBCT scan. Dr. Arjun measures the bone height and width, checks the position of nerves and sinuses, and chooses the implant size before surgery. The placement itself is done under local anaesthesia and most patients are back at work the next day.",
      "After a healing period of about three months, we take a digital impression and fit the final crown. We use established implant systems with long track records, and give you the implant card and warranty details for your records.",
    ),
    benefits: [
      "Fixed, natural-looking replacement for a missing tooth",
      "Neighbouring teeth stay untouched",
      "Helps preserve jawbone after tooth loss",
      "3D CBCT planning for precise, predictable placement",
      "Can last a lifetime with good care",
    ],
    procedureSteps: [
      "Consultation and 3D CBCT scan",
      "Digital treatment plan with implant size and position",
      "Implant placement under local anaesthesia",
      "Healing period of about three months",
      "Digital impression and fitting of the final crown",
    ],
    durationMins: 90,
    priceFrom: 25000,
    price: 25000,
    gstPercent: 0,
    image: "1593022356769-11f762e25ed9",
    icon: "Award",
    featured: true,
  },
  {
    slug: "all-on-4-implants",
    name: "All-on-4 full-arch implants",
    category: "implants-replacement",
    tagline: "A full set of fixed teeth on just four implants.",
    description: p(
      "All-on-4 replaces all the teeth in one jaw with a fixed bridge supported by four strategically angled implants. It is designed for people who have lost most of their teeth or are struggling with loose dentures.",
      "Because the back implants are tilted, we can usually avoid bone grafting even where bone has thinned. In suitable cases a fixed temporary set of teeth is attached within days of surgery, so you never go without teeth. The final bridge is fitted once healing is complete.",
      "This is a major treatment, so planning is thorough: a CBCT scan, a medical review with your physician if needed, and a written plan with every stage and cost spelled out.",
    ),
    benefits: [
      "Fixed teeth that do not come out like dentures",
      "Often avoids bone grafting",
      "Temporary fixed teeth possible within days",
      "Restores chewing so you can eat normally again",
      "Fully written, staged plan and cost before you begin",
    ],
    procedureSteps: [
      "Consultation, CBCT scan and medical review",
      "Digital planning of implant positions and smile design",
      "Removal of failing teeth and placement of four implants",
      "Fixed temporary bridge attached",
      "Final bridge fitted after healing, with regular reviews",
    ],
    durationMins: 90,
    priceFrom: 250000,
    price: 250000,
    gstPercent: 0,
    image: "1551601651-2a8555f1a136",
    icon: "HeartHandshake",
  },
  {
    slug: "crowns-bridges",
    name: "Crowns & bridges",
    category: "implants-replacement",
    tagline: "Strong, natural-looking caps for weak or missing teeth.",
    description: p(
      "A crown covers a damaged, cracked or root-canal-treated tooth to protect it and restore its shape. A bridge uses crowns on the teeth either side of a gap to hold a replacement tooth in between.",
      "We offer metal-ceramic, full zirconia and lithium disilicate (E.max) crowns, and will recommend the right one for the position of the tooth and your bite. Impressions are taken digitally with an intraoral scanner, so there is no messy impression material.",
    ),
    benefits: [
      "Protects root-canal-treated teeth from cracking",
      "Shade-matched to your natural teeth",
      "Digital scans instead of impression trays",
      "Choice of zirconia, E.max or metal-ceramic",
    ],
    procedureSteps: [
      "Tooth assessment and shade selection",
      "Tooth shaped under local anaesthesia",
      "Digital scan sent to the lab, temporary crown fitted",
      "Final crown checked for fit and bite, then cemented",
    ],
    durationMins: 60,
    priceFrom: 6000,
    price: 6000,
    gstPercent: 0,
    image: "1600170311833-c2cf5280ce49",
    icon: "Crown",
  },
  {
    slug: "dentures",
    name: "Dentures",
    category: "implants-replacement",
    tagline: "Comfortable complete and partial dentures that stay put.",
    description: p(
      "Dentures are removable replacements for missing teeth. A well-made denture should fit snugly, look natural and let you chew and speak with confidence.",
      "We take careful impressions and bite records, and check the appearance with you at a try-in stage before the denture is finished. For people whose lower denture keeps lifting, we can add two implants to clip it firmly in place.",
    ),
    benefits: [
      "Natural-looking teeth chosen with you at a try-in",
      "Careful fit to reduce sore spots",
      "Option to secure with implants later",
      "Adjustments included in the first month",
    ],
    procedureSteps: [
      "Examination and preliminary impressions",
      "Final impressions and bite registration",
      "Try-in of the teeth in wax to check fit and appearance",
      "Denture fitted with care instructions",
      "Review and adjustments after a week",
    ],
    durationMins: 45,
    priceFrom: 15000,
    price: 15000,
    gstPercent: 0,
    image: "1468493858157-0da44aaf1d13",
    icon: "SmilePlus",
  },
  {
    slug: "braces",
    name: "Metal & ceramic braces",
    category: "orthodontics",
    tagline: "Reliable tooth straightening for every age.",
    description: p(
      "Braces gently move teeth into better positions using brackets bonded to the teeth and a wire that is adjusted every few weeks. They work for almost every type of crowding, spacing and bite problem.",
      "Metal braces are the most economical and robust choice. Ceramic braces use tooth-coloured brackets that are far less noticeable. Dr. Kavya will recommend the right option after studying your X-rays and models, and give you a realistic treatment time, usually 12 to 24 months.",
    ),
    benefits: [
      "Treats even complex crowding and bite problems",
      "Tooth-coloured ceramic option available",
      "Suitable for children, teenagers and adults",
      "Retainers included at the end of treatment",
    ],
    procedureSteps: [
      "Orthodontic records: photos, X-rays and digital scans",
      "Treatment plan and timeline discussion",
      "Brackets bonded and first wire placed",
      "Adjustment visits every four to six weeks",
      "Braces removed and retainers fitted",
    ],
    durationMins: 60,
    priceFrom: 30000,
    price: 30000,
    gstPercent: 0,
    image: "1606265752439-1f18756aa5fc",
    icon: "Wrench",
  },
  {
    slug: "clear-aligners",
    name: "Clear aligners",
    category: "orthodontics",
    tagline: "Straighter teeth with nearly invisible, removable trays.",
    description: p(
      "Clear aligners are a series of thin, transparent trays that move your teeth a little at a time. You change to a new set every one to two weeks and can take them out to eat, brush and floss.",
      "We start with a digital scan of your teeth and show you a 3D simulation of how they will move and where they will end up. Treatment typically takes 6 to 18 months, with short check-ups every six to eight weeks.",
      "Aligners only work when they are worn: about 22 hours a day. If that sounds difficult for your routine, Dr. Kavya will tell you honestly and discuss braces instead.",
    ),
    benefits: [
      "Nearly invisible during treatment",
      "Removable for eating, brushing and special occasions",
      "3D preview of your result before you start",
      "Fewer and shorter clinic visits than braces",
      "Smooth plastic, no wires to irritate cheeks",
    ],
    procedureSteps: [
      "Consultation and intraoral digital scan",
      "3D treatment simulation reviewed together",
      "First aligners fitted with small tooth-coloured attachments",
      "New aligners every one to two weeks, check-ups every six to eight weeks",
      "Retainers to hold the final result",
    ],
    durationMins: 45,
    priceFrom: 65000,
    price: 65000,
    gstPercent: 0,
    image: "1609840114035-3c981b782dfe",
    icon: "Smile",
    featured: true,
  },
  {
    slug: "teeth-whitening",
    name: "Teeth whitening",
    category: "cosmetic-dentistry",
    tagline: "A noticeably brighter smile in a single visit.",
    description: p(
      "Professional in-clinic whitening lightens stains from tea, coffee, tobacco and age, typically by several shades in about an hour. It is safer and far more effective than whitening toothpastes or online kits.",
      "We check your teeth and gums first, since whitening does not change the colour of fillings or crowns and should not be done over untreated decay. Your gums are protected with a barrier before the whitening gel is applied in timed cycles.",
    ),
    benefits: [
      "Visible results in one appointment",
      "Gums protected throughout",
      "Desensitising treatment included",
      "Take-home touch-up kit available",
    ],
    procedureSteps: [
      "Check-up and shade recording",
      "Cleaning to remove surface deposits",
      "Gum barrier applied",
      "Whitening gel applied in timed cycles",
      "Final shade check and aftercare advice",
    ],
    durationMins: 60,
    priceFrom: 6000,
    price: 6000,
    gstPercent: 18,
    image: "1607990281513-2c110a25bd8c",
    icon: "Sparkles",
    featured: true,
  },
  {
    slug: "smile-design-veneers",
    name: "Smile design & veneers",
    category: "cosmetic-dentistry",
    tagline: "Thin porcelain veneers designed around your face.",
    description: p(
      "Veneers are thin shells of porcelain bonded to the front of teeth to change their shape, colour and alignment. They are ideal for chipped, discoloured, uneven or gapped front teeth.",
      "We begin with photographs and a digital smile design, then create a mock-up directly on your teeth so you can see and approve the new smile before any tooth is prepared. Preparation is minimal, and in some cases no drilling is needed at all.",
    ),
    benefits: [
      "Preview your new smile before committing",
      "Minimal tooth preparation",
      "Stain-resistant porcelain",
      "Corrects shape, colour and small gaps together",
    ],
    procedureSteps: [
      "Smile consultation with photographs",
      "Digital smile design and in-mouth mock-up",
      "Minimal preparation and digital scan",
      "Veneers bonded and bite refined",
    ],
    durationMins: 90,
    priceFrom: 8000,
    price: 8000,
    gstPercent: 18,
    image: "1494790108377-be9c29b29330",
    icon: "BadgeCheck",
  },
  {
    slug: "scaling-polishing",
    name: "Scaling & polishing",
    category: "preventive-general",
    tagline: "A deep clean that protects your gums.",
    description: p(
      "Even with good brushing, hard deposits called tartar build up along the gum line. Tartar irritates the gums, causing bleeding, bad breath and eventually loosening of teeth.",
      "Ultrasonic scaling removes tartar gently, and polishing removes surface stains so teeth feel smooth and clean. We recommend it every six months for most people, and more often for smokers, diabetics and people with gum disease.",
    ),
    benefits: [
      "Stops bleeding gums and bad breath",
      "Removes tea and coffee stains",
      "Prevents gum disease and tooth loss",
      "Quick and comfortable",
    ],
    procedureSteps: [
      "Gum health check",
      "Ultrasonic scaling above and below the gum line",
      "Polishing to remove stains",
      "Personalised brushing and flossing advice",
    ],
    durationMins: 45,
    priceFrom: 800,
    price: 800,
    gstPercent: 0,
    image: "1588776813677-77aaf5595b83",
    icon: "ShieldCheck",
  },
  {
    slug: "tooth-coloured-fillings",
    name: "Tooth-coloured fillings",
    category: "preventive-general",
    tagline: "Invisible repairs for cavities and chipped teeth.",
    description: p(
      "Composite fillings repair cavities and small chips with a tooth-coloured material that bonds directly to the tooth. Because they bond, we can remove less healthy tooth than with older silver fillings.",
      "Catching a cavity early with a simple filling is the best way to avoid a root canal later. Most fillings take 20 to 30 minutes.",
    ),
    benefits: [
      "Matches your natural tooth colour",
      "Conserves healthy tooth structure",
      "Mercury-free",
      "Done in a single short visit",
    ],
    procedureSteps: [
      "Cavity diagnosed with examination and X-ray",
      "Tooth numbed if needed",
      "Decay removed and tooth cleaned",
      "Composite placed in layers and hardened with light",
      "Shaped and polished to fit your bite",
    ],
    durationMins: 30,
    priceFrom: 1000,
    price: 1000,
    gstPercent: 0,
    image: "1606811841689-23dfddce3e95",
    icon: "Activity",
  },
  {
    slug: "wisdom-tooth-removal",
    name: "Wisdom tooth removal",
    category: "implants-replacement",
    tagline: "Gentle surgical removal of troublesome wisdom teeth.",
    description: p(
      "Wisdom teeth often do not have room to come through properly. Partly erupted or impacted wisdom teeth trap food and cause repeated swelling, pain and decay in the neighbouring molar.",
      "Dr. Arjun assesses the position of the tooth and its relation to the nerve on an X-ray or CBCT scan before advising removal. The procedure is done under local anaesthesia, and you go home with written aftercare instructions and his number in case you have questions.",
    ),
    benefits: [
      "Ends recurring pain and swelling",
      "Protects the neighbouring molar",
      "Performed by an oral surgeon",
      "Clear aftercare and follow-up included",
    ],
    procedureSteps: [
      "X-ray or CBCT to assess the tooth and nerve",
      "Local anaesthesia",
      "Tooth removed, sectioned if needed",
      "Dissolvable stitches placed",
      "Review after a week",
    ],
    durationMins: 60,
    priceFrom: 1500,
    price: 1500,
    gstPercent: 0,
    image: "1588776814546-daab30f310ce",
    icon: "Syringe",
  },
  {
    slug: "kids-dentistry",
    name: "Kids dentistry",
    category: "childrens-dentistry",
    tagline: "Calm, friendly dental care for growing smiles.",
    description: p(
      "Children's visits are about building trust as much as treating teeth. We take time to let your child explore the chair, the light and the instruments before anything happens.",
      "We offer check-ups, fluoride varnish, pit and fissure sealants, small fillings and treatment for milk teeth, along with advice on brushing, diet and habits like thumb-sucking. We also watch how the jaws and teeth are developing so any orthodontic concern is caught early.",
    ),
    benefits: [
      "Gentle, unhurried approach for nervous children",
      "Preventive sealants and fluoride",
      "Early check of bite and jaw growth",
      "Practical advice for parents",
    ],
    procedureSteps: [
      "Friendly introduction to the clinic and chair",
      "Examination of teeth and growth",
      "Cleaning and fluoride varnish",
      "Sealants or fillings if needed",
      "Brushing demonstration for child and parent",
    ],
    durationMins: 30,
    priceFrom: 500,
    price: 500,
    gstPercent: 0,
    image: "1607613009820-a29f7bb81c04",
    icon: "Baby",
  },
];

// ───────────────────────────── Why us / stats ─────────────────────────────

export const WHY_US = [
  {
    icon: "Microscope",
    title: "Root canals by specialists",
    description:
      "Every root canal is done by an endodontist using rotary files, an electronic apex locator and magnification, which is why most finish in a single sitting.",
  },
  {
    icon: "ScanLine",
    title: "Implants planned in 3D",
    description:
      "We plan each implant on a CBCT scan, so bone, nerves and sinuses are measured and the implant size is chosen before surgery begins.",
  },
  {
    icon: "ShieldCheck",
    title: "Sterilisation you can trust",
    description:
      "Instruments are cleaned, sealed in pouches and sterilised in a Class B autoclave. You will see us open a fresh pouch at your chair.",
  },
  {
    icon: "HeartPulse",
    title: "A gentle, painless approach",
    description:
      "Numbing gel before every injection and computer-controlled anaesthesia that delivers it slowly. Anxious patients are always welcome to ask for a pause.",
  },
  {
    icon: "BadgeIndianRupee",
    title: "Written estimates, no surprises",
    description:
      "You get a written estimate with every stage and cost before treatment starts. If the plan changes, we discuss it with you first.",
  },
  {
    icon: "Clock",
    title: "Easy to find, open evenings",
    description:
      "We are opposite Sabhari Eye Hospital, open until 8:30 PM Monday to Saturday and on Sunday mornings, so you do not have to miss work.",
  },
];

export const STATS = [
  { value: "15+", label: "Years caring for Hosur" },
  { value: "12,000+", label: "Patients treated" },
  { value: "2,500+", label: "Root canals completed" },
  { value: "800+", label: "Implants placed" },
];

// ───────────────────────────── FAQs ─────────────────────────────

export const FAQS: Array<{ question: string; answer: string; service?: string }> = [
  {
    question: "Do you accept dental insurance?",
    answer:
      "We do not bill insurers directly, but we give you a detailed invoice with treatment codes, X-ray reports and a doctor's certificate on request, so you can claim reimbursement from your insurer or employer. Many corporate policies in Hosur and Bengaluru cover root canals and extractions.",
  },
  {
    question: "How can I pay?",
    answer:
      "You can pay by UPI, debit or credit card, net banking or cash, and invoices can also be paid online from your patient portal. For implants, aligners and other larger treatments we can split payment across stages, and no-cost EMI is available on most credit cards.",
  },
  {
    question: "What happens at my first visit?",
    answer:
      "We take your medical history, examine your teeth and gums, and take digital X-rays if needed. The doctor then explains what they found, shows you the images, and gives you a written plan with costs. Nothing is done without your agreement. Please bring a list of any medicines you take.",
  },
  {
    question: "Do you handle dental emergencies?",
    answer:
      "Yes. If you have severe toothache, swelling, a knocked-out tooth or a broken tooth, call or WhatsApp us and we will fit you in the same day wherever possible. If a tooth has been knocked out, keep it in milk and come in within an hour.",
  },
  {
    question: "Is there parking near the clinic?",
    answer:
      "Two-wheeler parking is available directly in front of the clinic, and cars can park along the service road opposite Sabhari Eye Hospital. Evening slots after 7 PM are usually the easiest for parking.",
  },
  {
    question: "At what age should my child first see a dentist?",
    answer:
      "Ideally by their first birthday, or within six months of the first tooth appearing. Early visits are short and gentle, and help catch decay in milk teeth before it causes pain. After that, a check-up every six months is enough for most children.",
  },
  {
    question: "Is root canal treatment painful?",
    answer:
      "With modern anaesthesia it should feel no different from getting a filling. We apply numbing gel first and use computer-controlled anaesthesia, so most patients feel only pressure. The tooth may feel tender for two or three days afterwards, which a simple painkiller manages.",
    service: "root-canal-treatment",
  },
  {
    question: "How many sittings does a root canal take?",
    answer:
      "Most root canals at our clinic are completed in a single sitting of 60 to 90 minutes. If there is active swelling or a lot of infection, we place medicine inside the tooth and finish in a second visit a week later. A crown, if needed, takes one or two more short visits.",
    service: "root-canal-treatment",
  },
  {
    question: "How long do dental implants last?",
    answer:
      "Studies show more than 95% of implants are still working well after ten years, and many last a lifetime. The crown on top may need replacing after 15 to 20 years. Brushing, flossing around the implant and six-monthly check-ups make the biggest difference.",
    service: "dental-implants",
  },
  {
    question: "Can I get implants if I have diabetes?",
    answer:
      "Usually yes, as long as your diabetes is well controlled. We check your HbA1c before surgery and coordinate with your physician if needed. Well-controlled diabetic patients have success rates close to non-diabetic patients. Smoking is a bigger risk, and we will advise you on that too.",
    service: "dental-implants",
  },
  {
    question: "How many hours a day do I need to wear clear aligners?",
    answer:
      "About 22 hours a day. You take them out only to eat, drink anything other than water, and brush. Wearing them less slows treatment and can mean extra aligners. Most people get used to them within a week.",
    service: "clear-aligners",
  },
  {
    question: "Will teeth whitening make my teeth sensitive?",
    answer:
      "Some people feel mild sensitivity for a day or two after whitening. We apply a desensitising gel at the end of the session and recommend a sensitivity toothpaste for a week. Whitening does not damage enamel when it is done professionally.",
    service: "teeth-whitening",
  },
  {
    question: "Am I too old for braces?",
    answer:
      "No. Teeth can be moved at any age as long as the gums and bone are healthy. Many of our orthodontic patients are in their thirties and forties. Adults often prefer ceramic braces or clear aligners because they are less noticeable.",
    service: "braces",
  },
  {
    question: "How long does it take to recover from wisdom tooth removal?",
    answer:
      "Most people are back to normal activities in two to three days. Swelling peaks on the second day and settles within a week. Eat soft, cool food for the first day, avoid spitting and smoking, and take the prescribed medicines. Stitches dissolve on their own.",
    service: "wisdom-tooth-removal",
  },
];

// ───────────────────────────── Gallery ─────────────────────────────

export const GALLERY = [
  { title: "Reception and waiting area", category: "Clinic", image: "1629909615184-74f495363b67" },
  { title: "Chair 1, our endodontic suite", category: "Clinic", image: "1629909613654-28e377c37b09" },
  { title: "Treatment room with overhead light", category: "Clinic", image: "1445527815219-ecbfec67492e" },
  { title: "Implant surgery suite", category: "Clinic", image: "1598256989800-fe5f95da9787" },
  { title: "Reviewing a digital X-ray with a patient", category: "Equipment", image: "1588776814546-1ffcf47267a5" },
  { title: "Intraoral digital scanning", category: "Equipment", image: "1600170311833-c2cf5280ce49" },
  { title: "Dr. Narayani working under magnification", category: "Team", image: "1588776813677-77aaf5595b83" },
  { title: "Our team with a patient after treatment", category: "Team", image: "1606811841689-23dfddce3e95" },
  {
    title: "Whitening, six shades brighter in one visit",
    category: "Before & After",
    image: "1606811971618-4486d14f3f99",
    after: "1607990281513-2c110a25bd8c",
  },
  {
    title: "Smile design with four porcelain veneers",
    category: "Before & After",
    image: "1606265752439-1f18756aa5fc",
    after: "1494790108377-be9c29b29330",
  },
];

// ───────────────────────────── Videos ─────────────────────────────

export const VIDEOS: Array<{
  youtubeId: string;
  title: string;
  description: string;
  category: "EDUCATION" | "PROCEDURE";
  service?: string;
  durationLabel: string;
  featured?: boolean;
}> = [
  {
    youtubeId: "0s35QCFg7p0",
    title: "Root canal treatment, step by step",
    description: "What actually happens during a root canal, from numbing to the final seal, explained in under five minutes.",
    category: "PROCEDURE",
    service: "root-canal-treatment",
    durationLabel: "4:12",
    featured: true,
  },
  {
    youtubeId: "P3BJ6jR-_cI",
    title: "Inside a root canal: a 3D animation",
    description: "A 3D look inside the tooth showing how infected pulp is removed and the canals are cleaned and sealed.",
    category: "EDUCATION",
    service: "root-canal-treatment",
    durationLabel: "2:48",
  },
  {
    youtubeId: "vjhHnTCSy0U",
    title: "How a dental implant replaces a missing tooth",
    description: "The implant, the abutment and the crown: how the three parts work together to replace a tooth root and crown.",
    category: "EDUCATION",
    service: "dental-implants",
    durationLabel: "3:05",
    featured: true,
  },
  {
    youtubeId: "g-i3P-D6p7M",
    title: "Single-tooth implant placement",
    description: "An animated walk-through of placing a single implant, the healing period and fitting the final crown.",
    category: "PROCEDURE",
    service: "dental-implants",
    durationLabel: "2:36",
  },
  {
    youtubeId: "KBXr8V7raLM",
    title: "All-on-4: a full set of fixed teeth on four implants",
    description: "How four angled implants can support a complete fixed bridge, often without bone grafting.",
    category: "PROCEDURE",
    service: "all-on-4-implants",
    durationLabel: "3:40",
    featured: true,
  },
  {
    youtubeId: "VXTJPFRzkvk",
    title: "What is a dental crown?",
    description: "Why a weak or root-canal-treated tooth needs a crown, and how the tooth is prepared and the crown fitted.",
    category: "EDUCATION",
    service: "crowns-bridges",
    durationLabel: "2:20",
  },
  {
    youtubeId: "6XuYAT7vUzw",
    title: "Crown preparation and fitting",
    description: "A closer look at shaping the tooth, taking the impression and cementing the final crown.",
    category: "PROCEDURE",
    service: "crowns-bridges",
    durationLabel: "3:18",
  },
  {
    youtubeId: "lM5njl4u8_A",
    title: "How clear aligners straighten teeth",
    description: "How a series of clear trays moves teeth gradually, and what wearing them day to day is like.",
    category: "EDUCATION",
    service: "clear-aligners",
    durationLabel: "2:55",
    featured: true,
  },
  {
    youtubeId: "lsSE1BPxxUs",
    title: "Professional teeth whitening explained",
    description: "How in-clinic whitening works, how long results last and how to keep sensitivity to a minimum.",
    category: "EDUCATION",
    service: "teeth-whitening",
    durationLabel: "3:10",
  },
  {
    youtubeId: "BapR9J86ZZw",
    title: "How to brush your teeth properly",
    description: "The NHS guide to brushing: the right angle, the right time and the right amount of toothpaste.",
    category: "EDUCATION",
    service: "scaling-polishing",
    durationLabel: "1:52",
  },
  {
    youtubeId: "3oG_JLuQ8T8",
    title: "Brushing technique for healthy gums",
    description: "A simple routine for cleaning along the gum line, where most gum problems start.",
    category: "EDUCATION",
    service: "scaling-polishing",
    durationLabel: "2:30",
  },
  {
    youtubeId: "WviE5aa5Ha0",
    title: "How to floss correctly",
    description: "Step-by-step flossing so you clean between teeth without hurting your gums.",
    category: "EDUCATION",
    service: "scaling-polishing",
    durationLabel: "1:45",
  },
  {
    youtubeId: "SRivxlG8Bmc",
    title: "Flossing tips for beginners",
    description: "Easy ways to make flossing a habit, including floss holders and interdental brushes.",
    category: "EDUCATION",
    service: "scaling-polishing",
    durationLabel: "2:05",
  },
];

// ───────────────────────────── Reviews ─────────────────────────────

export type ReviewSeed = {
  author: string;
  meta: string;
  rating: number;
  title?: string;
  text: string;
  source: "GOOGLE" | "JUSTDIAL" | "PRACTO" | "PORTAL";
  service?: string;
  daysAgo: number;
  featured?: boolean;
  reply?: string;
  patientKey?: string; // seeded patient key for PORTAL reviews
  status?: "APPROVED" | "PENDING";
};

export const REVIEWS: ReviewSeed[] = [
  {
    author: "Priya Raman",
    meta: "Root canal patient, Hosur",
    rating: 5,
    title: "Root canal in one sitting, no pain at all",
    text: "I had been putting off a root canal on my lower molar for months because I was scared. Dr. Narayani showed me the X-ray, explained everything, and finished it in one sitting. I honestly felt only pressure. The crown work was explained with costs upfront too.",
    source: "PORTAL",
    service: "root-canal-treatment",
    daysAgo: 38,
    featured: true,
    patientKey: "priya",
  },
  {
    author: "Lakshmi Venkatesan",
    meta: "Implant patient, Hosur",
    rating: 5,
    title: "Careful with my diabetes",
    text: "At 63 and diabetic, I was worried about implants. Dr. Arjun checked my sugar reports, spoke to my physician and planned everything on a 3D scan. Surgery was quicker than I expected and the healing was smooth. I can chew on that side again after years.",
    source: "PORTAL",
    service: "dental-implants",
    daysAgo: 22,
    featured: true,
    patientKey: "lakshmi",
    reply: "Thank you, amma. It has been a pleasure looking after you. See you at your crown appointment!",
  },
  {
    author: "Rajesh Kumar",
    meta: "Wisdom tooth patient, Hosur",
    rating: 5,
    text: "Impacted wisdom tooth removed by Dr. Arjun. He told me exactly how the week would go and it went exactly like that. Swelling for two days and that was it. Very professional.",
    source: "PORTAL",
    service: "wisdom-tooth-removal",
    daysAgo: 30,
    patientKey: "rajesh",
  },
  {
    author: "Karthik Subramanian",
    meta: "Clear aligner patient, Electronic City",
    rating: 5,
    title: "Saw my result before starting",
    text: "Dr. Kavya showed me a 3D simulation of how my teeth would move before I paid anything. Two months in and the gap at the front has already closed. Check-ups are quick, which matters when you work in Electronic City.",
    source: "PORTAL",
    service: "clear-aligners",
    daysAgo: 15,
    featured: true,
    patientKey: "karthik",
  },
  {
    author: "Shobha Ramachandran",
    meta: "Re-root canal patient, Bagalur",
    rating: 5,
    text: "Another clinic told me my tooth had to be removed because an old root canal had failed. Dr. Narayani found a missed canal and redid the treatment. Six months later it is perfectly fine. So grateful I took a second opinion here.",
    source: "GOOGLE",
    service: "re-root-canal-treatment",
    daysAgo: 120,
    featured: true,
    reply: "Thank you for trusting us with a second opinion, Shobha. Saving teeth is exactly why we do this.",
  },
  {
    author: "Manjunath Gowda",
    meta: "All-on-4 patient, Attibele",
    rating: 5,
    title: "Fixed teeth after years of dentures",
    text: "My father had loose dentures for ten years. With All-on-4 he got fixed teeth within a week of surgery. Every stage and cost was written down before we started. He eats chapati and peanuts again.",
    source: "GOOGLE",
    service: "all-on-4-implants",
    daysAgo: 210,
    featured: true,
  },
  {
    author: "Anjali Sharma",
    meta: "Whitening patient, Electronic City",
    rating: 5,
    text: "Got whitening done before my wedding. Clear explanation of what to expect, mild sensitivity for one day only, and the shade change is very noticeable. Clinic is spotless.",
    source: "PRACTO",
    service: "teeth-whitening",
    daysAgo: 95,
  },
  {
    author: "Venkatesh Iyer",
    meta: "Crown patient, Hosur",
    rating: 4,
    text: "Good work on my zirconia crown, fits perfectly and matches my other teeth. Had to wait about 20 minutes past my slot on a Saturday evening, otherwise excellent.",
    source: "GOOGLE",
    service: "crowns-bridges",
    daysAgo: 160,
    reply: "Thank you for the honest feedback, Venkatesh. Saturday evenings are our busiest; we have since added a buffer to the schedule.",
  },
  {
    author: "Fathima Begum",
    meta: "Scaling patient, Krishnagiri",
    rating: 5,
    text: "My gums used to bleed every time I brushed. After scaling and the brushing tips from the doctor, the bleeding has stopped completely. Worth the drive from Krishnagiri.",
    source: "JUSTDIAL",
    service: "scaling-polishing",
    daysAgo: 70,
  },
  {
    author: "Suresh Babu",
    meta: "Root canal patient, Bagalur",
    rating: 5,
    text: "Came in at night with terrible tooth pain. They saw me within half an hour and Dr. Narayani did the root canal the same evening. Pain was gone by the next morning.",
    source: "GOOGLE",
    service: "root-canal-treatment",
    daysAgo: 55,
    featured: true,
  },
  {
    author: "Deepika Raghavan",
    meta: "Parent of a young patient, Hosur",
    rating: 5,
    text: "My six-year-old cried at the last dentist. Here Dr. Kavya let her play with the mirror and water spray first, and she sat through the whole cleaning. She now asks when she can go back.",
    source: "GOOGLE",
    service: "kids-dentistry",
    daysAgo: 45,
  },
  {
    author: "Arvind Hegde",
    meta: "Implant patient, Electronic City",
    rating: 5,
    text: "Lost a molar in an accident. Dr. Arjun placed the implant after a CBCT scan and the crown went on three months later. Feels exactly like my own tooth. Fair pricing compared to Bengaluru.",
    source: "PRACTO",
    service: "dental-implants",
    daysAgo: 250,
  },
  {
    author: "Kavitha Murthy",
    meta: "Braces patient, Hosur",
    rating: 4,
    text: "My daughter's ceramic braces are almost done and her teeth look great. Adjustment visits are quick. Only wish evening slots were easier to get during exam season.",
    source: "JUSTDIAL",
    service: "braces",
    daysAgo: 180,
  },
  {
    author: "Ramya Krishnan",
    meta: "Veneers patient, Bengaluru",
    rating: 5,
    text: "They did a mock-up of the veneers directly on my teeth so I could see the result before anything was prepared. The final veneers look natural, not the bright white fake look I was afraid of.",
    source: "GOOGLE",
    service: "smile-design-veneers",
    daysAgo: 300,
  },
  {
    author: "Prakash Natarajan",
    meta: "Filling patient, Hosur",
    rating: 5,
    text: "Two small cavities filled in one short visit. The doctor showed me the cavities on the intraoral camera so I knew they were real. No upselling, which I appreciated.",
    source: "GOOGLE",
    service: "tooth-coloured-fillings",
    daysAgo: 140,
  },
  {
    author: "Sangeetha Pillai",
    meta: "Denture patient, Denkanikottai",
    rating: 4,
    text: "My mother's new dentures fit much better than her old ones. It took two small adjustments in the first week, which they did without charge.",
    source: "JUSTDIAL",
    service: "dentures",
    daysAgo: 230,
  },
  {
    author: "Naveen Reddy",
    meta: "Root canal patient, Attibele",
    rating: 5,
    text: "Very hygienic clinic, they opened a sealed instrument pouch in front of me. Root canal and crown done in two visits. Clear bill with everything itemised.",
    source: "PRACTO",
    service: "root-canal-treatment",
    daysAgo: 330,
  },
  {
    author: "Meena Krishnan",
    meta: "Check-up patient, Krishnagiri",
    rating: 5,
    text: "Booked online, got a confirmation message straight away and was seen on time. Simple, friendly, no fuss.",
    source: "PORTAL",
    daysAgo: 12,
    patientKey: "meena",
  },
  // Pending moderation
  {
    author: "Divya Nair",
    meta: "Whitening patient, Hosur",
    rating: 5,
    text: "Whitening done in about an hour and my teeth are visibly brighter. Staff were very polite.",
    source: "PORTAL",
    service: "teeth-whitening",
    daysAgo: 4,
    patientKey: "divya",
    status: "PENDING",
  },
  {
    author: "Harish Chandran",
    meta: "Hosur",
    rating: 4,
    text: "Good doctors. The wait on Sunday morning was a bit long but the treatment itself was quick.",
    source: "GOOGLE",
    daysAgo: 3,
    status: "PENDING",
  },
  {
    author: "Mohammed Irfan",
    meta: "Root canal patient, Attibele",
    rating: 5,
    text: "Root canal was painless, as promised. Thank you Dr. Narayani and team.",
    source: "PORTAL",
    service: "root-canal-treatment",
    daysAgo: 2,
    patientKey: "irfan",
    status: "PENDING",
  },
];

// ───────────────────────────── Enquiries ─────────────────────────────

export const ENQUIRIES = [
  {
    name: "Sunitha Rao",
    phone: "9845098761",
    email: "sunitha.rao@example.com",
    subject: "Implant cost",
    message: "My father (68) has two missing back teeth on the lower side. Could you share an approximate cost for implants and whether a scan is needed first?",
    status: "NEW" as const,
    daysAgo: 0,
  },
  {
    name: "Gopal Krishnan",
    phone: "9845098762",
    email: null,
    subject: "Sunday appointment",
    message: "Is the clinic open this Sunday morning? I have pain in an upper tooth since yesterday.",
    status: "NEW" as const,
    daysAgo: 1,
  },
  {
    name: "Nisha Thomas",
    phone: "9845098763",
    email: "nisha.t@example.com",
    subject: "Aligners for my son",
    message: "My son is 15 and has crowded lower teeth. Is he old enough for clear aligners or would you suggest braces?",
    status: "CONTACTED" as const,
    notes: "Called back; booked consultation with Dr. Kavya next week.",
    daysAgo: 4,
  },
  {
    name: "Bharath Kumar",
    phone: "9845098764",
    email: null,
    subject: "Root canal",
    message: "Dentist in Krishnagiri said I need a root canal on a tooth that already had one. Do you do retreatment?",
    status: "CONVERTED" as const,
    notes: "Re-RCT consultation done with Dr. Narayani.",
    daysAgo: 12,
  },
  {
    name: "Lalitha Srinivasan",
    phone: "9845098765",
    email: "lalitha.s@example.com",
    subject: "Insurance reimbursement",
    message: "Can you provide an itemised bill and X-ray report for my company insurance claim?",
    status: "CONTACTED" as const,
    notes: "Explained reimbursement documents; will collect after treatment.",
    daysAgo: 20,
  },
];

// ───────────────────────────── Blog ─────────────────────────────

export const BLOG_POSTS: Array<{
  slug: string;
  title: string;
  excerpt: string;
  author: string;
  tags: string[];
  cover: string;
  daysAgo: number;
  content: string;
}> = [
  {
    slug: "root-canal-myths",
    title: "Root canal myths: what actually happens in the chair",
    excerpt:
      "Root canals have a reputation they no longer deserve. Here is what really happens during the treatment, why it is not painful, and when saving the tooth beats pulling it.",
    author: "Dr. Narayani Shankar",
    tags: ["Root canal", "Myths", "Pain"],
    cover: "1606811971618-4486d14f3f99",
    daysAgo: 112,
    content: p(
      "Say the words \"root canal\" to most people and they wince. The reputation comes from decades ago, when anaesthesia was less reliable and instruments were cruder. Today a root canal is usually no more uncomfortable than a filling. In fifteen years of practice in Hosur, the most common thing I hear after treatment is \"Is that it?\"",
      "Let us look at the myths we hear most often in the clinic, and what actually happens.",
      "## Myth 1: Root canals are extremely painful",
      "The pain people associate with a root canal is almost always the pain of the infection, not the treatment. An infected nerve inside a tooth causes throbbing, sleepless-night pain. The root canal removes that infected tissue, which is what makes the pain stop.",
      "During the procedure we apply a numbing gel first, then give local anaesthesia slowly using a computer-controlled delivery system. Slow delivery is the secret to a comfortable injection. Once the tooth is numb, most patients feel only pressure and vibration. If you feel anything sharp, you raise your hand and we stop.",
      "## Myth 2: It takes many painful visits",
      "Older techniques needed three or four appointments. With rotary nickel-titanium files and an electronic apex locator, which measures the exact length of each canal, we can clean and seal most teeth in a single sitting of 60 to 90 minutes.",
      "We do sometimes split treatment into two visits. If there is a lot of swelling or pus, it is better to place a medicine inside the tooth for a week and let the infection settle before sealing it.",
      "## Myth 3: It is better to just pull the tooth",
      "Extraction feels cheaper and quicker, but a missing tooth starts a chain of problems. Neighbouring teeth drift into the gap, the opposite tooth over-erupts, and chewing shifts to the other side. Replacing the tooth later with an implant or bridge costs several times more than the root canal would have.",
      "Your natural tooth, even after a root canal, is almost always the best tooth you will ever have.",
      "## Myth 4: A root-canal-treated tooth is dead and will fall out",
      "The nerve is removed, but the tooth stays firmly attached to the jaw by its ligament and continues to function normally. What changes is that the tooth becomes more brittle over time, especially back teeth that take heavy chewing forces. That is why we usually recommend a crown on molars and premolars after a root canal.",
      "## What actually happens in the chair",
      "Here is a typical single-sitting root canal at our clinic:",
      "- We take a digital X-ray to see the shape and number of roots.",
      "- The area is numbed with gel and then anaesthesia.",
      "- A thin rubber sheet called a rubber dam is placed around the tooth. It keeps the tooth dry and stops you swallowing any solutions.",
      "- A small opening is made in the top of the tooth to reach the canals.",
      "- The canals are cleaned and shaped with rotary files while being flushed with disinfecting solution.",
      "- The apex locator confirms we have reached the very end of each root.",
      "- The canals are filled with a rubber-like material called gutta-percha and sealed.",
      "- A filling closes the opening, and a final X-ray confirms the seal.",
      "## After the treatment",
      "Expect the tooth to feel tender when you bite for two or three days. This is the ligament around the root settling down, and an over-the-counter painkiller handles it. Avoid chewing hard food on that side until the crown is placed.",
      "If you have been living with a tooth that keeps you up at night, do not wait for it to get worse. A root canal done early is simpler, quicker and more predictable than one done after the infection has spread.",
    ),
  },
  {
    slug: "implants-vs-bridges",
    title: "Dental implants vs bridges: choosing what's right for you",
    excerpt:
      "Both implants and bridges replace a missing tooth with a fixed tooth. The right choice depends on your neighbouring teeth, your bone, your health and your budget.",
    author: "Dr. Arjun Prakash",
    tags: ["Implants", "Bridges", "Missing teeth"],
    cover: "1593022356769-11f762e25ed9",
    daysAgo: 84,
    content: p(
      "When a tooth is lost, most patients ask the same question: should I get an implant or a bridge? Both give you a fixed tooth that does not come out like a denture. But they work very differently, and the right answer depends on your situation.",
      "## How a bridge works",
      "A bridge uses the teeth on either side of the gap as anchors. Those teeth are trimmed down and covered with crowns, and the replacement tooth is attached between them as one connected piece.",
      "Bridges are a proven treatment. They can be completed in two or three visits over about two weeks, they do not need surgery, and the upfront cost is usually lower than an implant.",
      "The downside is what happens to the anchor teeth. If they are healthy, untouched teeth, we have to remove a significant amount of enamel to fit the crowns. Cleaning under a bridge also needs special floss threaders, and if decay starts under one of the anchor crowns, the whole bridge may need to be replaced.",
      "## How an implant works",
      "An implant is a small titanium screw placed in the jawbone where the root used to be. Over about three months the bone bonds tightly to it. A crown is then fixed on top.",
      "The great advantage is independence. The implant does not rely on the neighbouring teeth, so they are left completely untouched. You clean it like a natural tooth, and the implant also stimulates the jawbone, which otherwise slowly shrinks after a tooth is lost.",
      "Implants need a minor surgical procedure under local anaesthesia and a healing period, so the total time is longer. The upfront cost is higher, although over 15 to 20 years an implant often works out cheaper because it rarely needs replacing.",
      "## When we usually recommend an implant",
      "- The teeth next to the gap are healthy and have no large fillings.",
      "- There is enough bone, or bone can be added with a simple graft.",
      "- You are in reasonable general health, and any diabetes is well controlled.",
      "- You want the longest-lasting option and can allow three to four months for healing.",
      "## When a bridge may be the better choice",
      "- The neighbouring teeth already have large fillings or crowns and would benefit from being crowned anyway.",
      "- There is not enough bone and grafting is not practical for you.",
      "- There are medical reasons to avoid surgery.",
      "- You need a fixed tooth quickly, for example before an important event.",
      "## What about diabetes, smoking and age?",
      "Age on its own is rarely a barrier. We regularly place implants for patients in their sixties and seventies. Well-controlled diabetes is also usually fine; we check your HbA1c before surgery and speak to your physician if needed. Smoking is a bigger concern because it slows healing and increases the risk of implant failure. If you smoke, we will discuss cutting down or stopping around the time of surgery.",
      "## Why we plan every implant in 3D",
      "A regular X-ray shows bone height but not width. Before placing any implant, we take a CBCT scan, which gives a three-dimensional view of the jaw. It shows exactly how much bone is available and where nerves and sinuses lie. We plan the implant position on the computer before the day of surgery, which makes the procedure shorter, safer and more predictable.",
      "## The bottom line",
      "If your neighbouring teeth are healthy and you have adequate bone, an implant is usually the better long-term investment. If those teeth already need crowns, a bridge can be an excellent, economical solution. Either way, the right decision comes from an examination and a scan, not a price list. Book a consultation and we will show you both options on your own X-rays, with written costs for each.",
    ),
  },
  {
    slug: "care-after-root-canal",
    title: "How to care for your teeth after a root canal",
    excerpt:
      "What is normal after a root canal, what to eat, when to call us, and why the crown appointment matters more than most people think.",
    author: "Dr. Narayani Shankar",
    tags: ["Root canal", "Aftercare", "Crowns"],
    cover: "1607613009820-a29f7bb81c04",
    daysAgo: 56,
    content: p(
      "A root canal removes the source of infection, but how you look after the tooth in the following weeks decides how long it lasts. Here is the advice we give every patient who leaves our endodontic suite.",
      "## The first few hours",
      "Your lip, tongue and cheek will stay numb for two to three hours. Do not eat until the numbness wears off, because it is very easy to bite your cheek or tongue without realising. Warm drinks should also wait, as you will not be able to judge the temperature.",
      "If we have placed a temporary filling, it needs about an hour to set fully. Avoid chewing on that side for the rest of the day.",
      "## What is normal in the first few days",
      "It is normal for the tooth to feel tender when you bite, and for the gum around it to be a little sore. This usually peaks on the first or second day and settles within three to five days. It is the ligament around the root recovering from the cleaning, not a sign that something has gone wrong.",
      "- Take the painkiller we suggest, usually ibuprofen with paracetamol, for the first two days if needed.",
      "- If we prescribed antibiotics, finish the full course even if you feel better.",
      "- Rinse gently with warm salt water after meals.",
      "## What to eat",
      "Stick to soft foods on the opposite side for the first couple of days: idli, dosa, pongal, curd rice, upma, soft chapati, dal, bananas and eggs all work well. Avoid very hard or sticky foods like nuts, chikki, hard toffee and corn on the cob on the treated side until the final crown is in place.",
      "## When to call us",
      "Call or WhatsApp the clinic if you notice any of the following:",
      "- Swelling of the face or gum that is increasing rather than settling.",
      "- Severe pain that painkillers are not controlling after the second day.",
      "- The temporary filling has come out completely.",
      "- Your bite feels high, as if the treated tooth touches first.",
      "- A rash, itching or breathing difficulty after taking medicine.",
      "A high bite is a common and easy fix. We simply adjust the filling, which takes five minutes and makes an immediate difference.",
      "## Why the crown appointment matters",
      "Once the nerve is removed, a tooth gradually becomes more brittle. Back teeth take enormous force when we chew, and a root-canal-treated molar without a crown can crack. Unfortunately, a vertical crack through the root usually means the tooth cannot be saved.",
      "That is why we recommend a crown on most molars and premolars after a root canal, ideally within two to four weeks. Many patients feel fine after the root canal and delay the crown for months. Please do not. The crown protects the investment you have already made in saving the tooth.",
      "## Long-term care",
      "A root-canal-treated tooth can still get decay around its edges, and the gum around it can still get disease. Look after it like any other tooth:",
      "- Brush twice a day with a fluoride toothpaste, for two minutes each time.",
      "- Clean between your teeth daily with floss or an interdental brush.",
      "- Come for a check-up and cleaning every six months.",
      "- We will take a review X-ray after six to twelve months to confirm the area around the root has healed.",
      "With a good seal, a well-fitting crown and regular care, a root-canal-treated tooth can serve you for the rest of your life.",
    ),
  },
  {
    slug: "aligners-or-braces",
    title: "Clear aligners or braces? A practical guide for Hosur families",
    excerpt:
      "Aligners are not always better than braces, and braces are not old-fashioned. A plain comparison of cost, comfort, discipline and results to help your family decide.",
    author: "Dr. Kavya Menon",
    tags: ["Orthodontics", "Clear aligners", "Braces"],
    cover: "1609840114035-3c981b782dfe",
    daysAgo: 33,
    content: p(
      "Almost every week a parent asks me whether their teenager should get clear aligners or braces. Adults ask the same question for themselves. The honest answer is that both work very well when chosen for the right case, and each has trade-offs that matter more than the marketing suggests.",
      "## How each works",
      "Braces use small brackets bonded to the teeth and a wire running through them. Every four to six weeks we adjust or change the wire, which applies gentle, continuous pressure to move the teeth.",
      "Clear aligners are a series of thin transparent trays made from a digital scan of your teeth. Each tray is slightly different from the last. You switch to a new set every one to two weeks, and the teeth follow.",
      "## Appearance",
      "This is where aligners shine. They are close to invisible, which is why many working adults and college students prefer them. If braces are chosen, ceramic brackets in tooth colour are a good middle ground and are much less noticeable than metal.",
      "## Discipline: the most important difference",
      "Aligners only move teeth while they are in your mouth. They need to be worn about 22 hours a day, removed only for meals and brushing. If they spend time in a pocket or a lunch box, treatment slows down, and sometimes we need to make extra trays.",
      "Braces are fixed, so they work all the time without anyone having to remember. For younger teenagers who might not keep aligners in, braces are often the more reliable choice. I am always honest with parents about this, because a beautifully planned aligner case fails if the trays are not worn.",
      "## Food and cleaning",
      "With aligners there are no food restrictions, because you remove them to eat. You do need to brush before putting them back in, which takes some getting used to at work or school.",
      "With braces you must avoid hard and sticky foods such as murukku, hard candy, corn on the cob and chewing gum, which can break brackets. Cleaning around brackets takes extra time, and we teach every patient how to use an interdental brush.",
      "## Comfort and visits",
      "Both cause some pressure for a day or two after each change. Aligners have no wires to poke the cheeks, so they tend to be more comfortable day to day. They also need fewer and shorter clinic visits, usually every six to eight weeks, compared with every four to six weeks for braces.",
      "## Which cases suit which",
      "- Mild to moderate crowding, spacing and relapse after old braces: both work well; aligners are often preferred by adults.",
      "- Severe crowding, significant bite problems or teeth that need to rotate a lot: braces are usually more predictable.",
      "- Children whose jaws are still growing: braces or growth appliances are often more suitable at first.",
      "- People who travel frequently: aligners are convenient because several sets can be given in advance.",
      "## Cost",
      "In Hosur, metal braces typically start around ₹30,000 and ceramic braces cost a little more. Clear aligners start around ₹65,000, depending on the number of trays needed. Both include retainers at the end. We give you a written estimate after the consultation and scan, and we can split payment across the treatment.",
      "## Our approach",
      "At the first visit we take photographs, X-rays and a digital scan. For aligner cases we show you a 3D simulation of how your teeth will move and where they will finish. Then we talk through both options for your specific teeth. You will never be pushed towards the more expensive choice.",
      "Whichever you choose, the retainer at the end is not optional. Teeth have a memory and will try to drift back. Wearing your retainer as advised is what keeps the result for life.",
    ),
  },
  {
    slug: "childs-first-dental-visit",
    title: "Your child's first dental visit: what to expect",
    excerpt:
      "When to bring your child in, how to prepare them, and what we actually do at a first visit. A calm start makes a lifetime of easier dental care.",
    author: "Dr. Kavya Menon",
    tags: ["Children", "Prevention", "First visit"],
    cover: "1607613009820-a29f7bb81c04",
    daysAgo: 9,
    content: p(
      "A child's first experience at the dentist often shapes how they feel about dental care for the rest of their life. Our aim at the first visit is simple: your child should leave curious and comfortable, not scared. Here is what you can expect and how you can help.",
      "## When should the first visit be?",
      "We recommend the first visit by your child's first birthday, or within six months of the first tooth appearing. Many parents wait until there is a problem, often around age four or five. By then, decay in milk teeth can already be painful, and the first experience becomes a treatment rather than a friendly introduction.",
      "Milk teeth matter. They hold space for the permanent teeth, help children chew and speak properly, and decay in them can spread quickly and cause infection.",
      "## How to prepare your child",
      "- Talk about the visit positively and simply: \"The dentist will count your teeth and check they are strong.\"",
      "- Avoid words like hurt, pain, injection or drill, even to reassure. Children pick up on them.",
      "- Read a picture book about visiting the dentist, or play dentist at home with a toy.",
      "- Book a morning slot when your child is rested and fed.",
      "- Do not promise a reward for being brave. It suggests there is something to be brave about.",
      "## What happens at the first visit",
      "We use an approach called tell, show, do. Before anything goes into your child's mouth, we tell them what it is, show them how it works on a finger, and only then use it.",
      "For very young children, the examination often happens on a parent's lap, knee to knee with the dentist. Older children usually enjoy riding the chair up and down first.",
      "- We count and check the teeth for early signs of decay.",
      "- We look at the gums, the bite and how the jaws are developing.",
      "- If your child is comfortable, we clean and polish the teeth and may apply fluoride varnish.",
      "- We show you and your child how to brush properly, using a toothbrush the right size.",
      "- We talk about diet, bottle feeding at night, thumb-sucking and pacifiers.",
      "We do not do any treatment that is not urgent at the first visit, even if we find a small cavity. We prefer to build trust first and schedule the filling for another day.",
      "## Questions parents often ask",
      "How much toothpaste should my child use? A smear the size of a grain of rice until age three, then a pea-sized amount. Use a fluoride toothpaste and supervise brushing until about age eight.",
      "Are sweets the main cause of decay? How often sugar is eaten matters more than how much. Frequent snacking on biscuits, juice and chocolates through the day is more harmful than a dessert after a meal.",
      "What are sealants? A thin protective coating painted onto the chewing surfaces of the back teeth, usually the first permanent molars around age six. They fill the deep grooves where decay often starts.",
      "## After the first visit",
      "We recommend a check-up every six months. Regular, uneventful visits are the best way to make the dentist feel ordinary. If your child needs treatment later, a child who already trusts the clinic copes far better.",
      "You are welcome to bring your child along to a parent's check-up beforehand, so they can see that a visit to the dentist is just a normal part of looking after yourself.",
    ),
  },
];
