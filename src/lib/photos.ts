/**
 * Website photo slots. Each has an illustrative stock photo (public/photos, see CREDITS.md)
 * that the office can replace with a real school photo under Website content → Website photos.
 */
import "server-only";
import { db } from "./db";

export const PHOTO_SLOTS = {
  hero: { label: "Homepage main photo", file: "hero-walk", alt: "Children walking to school (illustrative photo)" },
  heroLeft: { label: "Homepage left photo", file: "teacher", alt: "A teacher helping pupils in an open-air class (illustrative photo)" },
  heroRight: { label: "Homepage right photo", file: "hero-study", alt: "Girls writing at their desks (illustrative photo)" },
  uniform: { label: "Admissions page photo", file: "hero-uniform", alt: "Two pupils in school uniform (illustrative photo)" },
  classroom: { label: "Classroom", file: "class-girls", alt: "Girls listening to a lesson (illustrative photo)" },
  lesson: { label: "Pupils at their desks", file: "smiling-boys", alt: "Two smiling boys in an open-air class (illustrative photo)" },
  teacher: { label: "Teaching", file: "teacher", alt: "A teacher helping pupils in an open-air class (illustrative photo)" },
  drawing: { label: "Creative work", file: "drawing", alt: "Two girls drawing together (illustrative photo)" },
  reading: { label: "Reading together", file: "reading", alt: "Children reading books together (illustrative photo)" },
  story: { label: "Story time", file: "story", alt: "A child turning the pages of a picture book (illustrative photo)" },
  library: { label: "Library", file: "library", alt: "Rows of library shelves (illustrative photo)" },
  books: { label: "Books", file: "books", alt: "A stack of books (illustrative photo)" },
  desk: { label: "Study desk", file: "desk", alt: "Books, pencils and letter blocks on a desk (illustrative photo)" },
  sports: { label: "Games and sport", file: "sports", alt: "Young children playing an outdoor game (illustrative photo)" },
  event: { label: "School events", file: "event", alt: "A pupil holding balloons at a school event (illustrative photo)" },
  activity: { label: "Class participation", file: "desk-writing", alt: "Two pupils writing at a desk (illustrative photo)" },
  room: { label: "Classroom interior", file: "empty-class", alt: "A tidy classroom with desks and a board (illustrative photo)" },
} as const;

export type Slot = keyof typeof PHOTO_SLOTS;
export type Pic = { src: string; alt: string; stock: boolean };

export async function getPhotos(): Promise<Record<Slot, Pic>> {
  const rows = await db.contentBlock.findMany({ where: { key: { in: ["photos", "hero"] } } });
  const saved = { ...((rows.find((r) => r.key === "photos")?.value ?? {}) as Record<string, string | null>) };
  const hero = (rows.find((r) => r.key === "hero")?.value as { id?: string } | null)?.id;
  if (hero) saved.hero = hero;
  return Object.fromEntries(Object.entries(PHOTO_SLOTS).map(([k, s]) => [k, saved[k]
    ? { src: `/files/${saved[k]}`, alt: k === "hero" ? "Al Mehdi Public School" : s.label, stock: false }
    : { src: `/photos/${s.file}.jpg`, alt: s.alt, stock: true }])) as Record<Slot, Pic>;
}
