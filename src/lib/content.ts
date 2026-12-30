/**
 * Editable website text. Defaults are deliberately general: facts such as history,
 * address and phone numbers stay empty (and hidden) until the school enters them.
 */
import "server-only";
import { db } from "./db";

type F = { label: string; value: string; long?: boolean; hint?: string };
export const CONTENT = {
  site: {
    title: "School details & contact",
    fields: {
      address: { label: "Address", value: "Kabir Wala Bahar Sharqi, Tehsil Ahmed Pur Sial, District Jhang, Punjab, Pakistan" }, phone: { label: "Phone", value: "" }, phone2: { label: "Second phone", value: "" },
      whatsapp: { label: "WhatsApp number (with country code)", value: "" }, email: { label: "Email", value: "" },
      hours: { label: "Working hours", value: "", long: true, hint: "One line per entry" },
      mapQuery: { label: "Google Maps search text or coordinates", value: "", hint: "Leave empty to hide the map" },
    },
  },
  home: {
    title: "Homepage",
    fields: {
      headline: { label: "Headline", value: "Where every child has a place to learn" },
      intro: { label: "Introduction", value: "Al Mehdi Public School is a Punjab Education Foundation affiliated school where learning costs families nothing. No tuition fees, free books, and teachers who want every child to succeed.", long: true },
      notice: { label: "Admission banner text", value: "Admission is free. Visit the school office or send an inquiry online." },
      why: { label: "Why choose us", value: "Free education | Families pay no tuition fee, so a child's schooling never depends on income.\nFree books | The books the school provides reach pupils at no cost.\nPEF affiliated | The school works with the Punjab Education Foundation.\nA caring start | We want every child to feel safe, respected and known by name.\nProgress you can see | Regular examinations and result cards show how your child is doing.\nParents included | Attendance, results and notices are open to you in the parent portal.", long: true, hint: "One per line: Title | Description" },
    },
  },
  about: {
    title: "About us",
    fields: {
      intro: { label: "School introduction", value: "Al Mehdi Public School serves families in Punjab as a school affiliated with the Punjab Education Foundation. We believe a child's future should be shaped by effort and curiosity, never by what a family can afford.", long: true },
      history: { label: "History", value: "", long: true, hint: "Hidden while empty" },
      mission: { label: "Mission", value: "To give every child a sound education, free of cost, in a place that is safe, respectful and encouraging.", long: true },
      vision: { label: "Vision", value: "A community in which every child reads with confidence, thinks for themselves, behaves with good character and gives something back.", long: true },
      philosophy: { label: "Educational philosophy", value: "Children learn best when they understand what they are doing, feel free to ask, and are encouraged to try again. Clear teaching and steady practice come first.", long: true },
      objectives: { label: "Objectives", value: "Strong reading, writing and number skills in the early years\nUnderstanding and curiosity ahead of rote memorising\nHonesty, discipline, courtesy and respect for others\nParents who are informed and involved\nNo child held back by the cost of schooling", long: true, hint: "One per line" },
    },
  },
  pef: {
    title: "PEF & free education",
    fields: {
      statement: { label: "Affiliation statement", value: "Al Mehdi Public School is affiliated with the Punjab Education Foundation (PEF). Education is provided free of cost: students are not charged tuition fees, and the books and educational facilities the school provides are free.", long: true },
    },
  },
  academics: {
    title: "Academics",
    fields: {
      intro: { label: "Introduction", value: "Every pupil belongs to a class and section for the academic session, with a timetable, named teachers and regular assessment through the year.", long: true },
      approach: { label: "Teaching and learning approach", value: "Lessons explained clearly, with room for questions\nClass practice and homework followed by feedback\nRegular tests and term examinations\nExtra attention when a child is finding something hard", long: true, hint: "One per line" },
      activities: { label: "Academic activities", value: "", long: true, hint: "One per line; hidden while empty" },
    },
  },
  facilities: { title: "Facilities page", fields: { intro: { label: "Introduction", value: "What pupils are given to learn with, all of it free of cost.", long: true } } },
  admissions: {
    title: "Admissions",
    fields: {
      intro: { label: "Introduction", value: "There is no admission fee and no tuition fee. Tell us about your child and the school office will guide you through the rest.", long: true },
      process: { label: "Admission process", value: "Send an inquiry online or visit the school office\nThe office contacts you to arrange a visit\nBring the required documents\nPlacement in a suitable class is confirmed", long: true, hint: "One step per line" },
      eligibility: { label: "Eligibility", value: "Children of school age may apply, subject to available seats and current Punjab Education Foundation rules. Please ask the office about the class suitable for your child.", long: true },
      documents: { label: "Required documents", value: "Child's B-Form or birth certificate\nParent or guardian CNIC copy\nRecent photographs of the child\nPrevious school leaving certificate, if any", long: true, hint: "One per line. Confirm with current PEF requirements." },
      announcement: { label: "Admission announcement", value: "", long: true, hint: "Hidden while empty" },
    },
  },
} satisfies Record<string, { title: string; fields: Record<string, F> }>;

export type ContentKey = keyof typeof CONTENT;
type Values<K extends ContentKey> = Record<keyof (typeof CONTENT)[K]["fields"], string>;

export async function getContent<K extends ContentKey>(key: K): Promise<Values<K>> {
  const saved = ((await db.contentBlock.findUnique({ where: { key } }))?.value ?? {}) as Record<string, string>;
  return Object.fromEntries(Object.entries(CONTENT[key].fields as Record<string, F>).map(([k, f]) => [k, saved[k] ?? f.value])) as Values<K>;
}
