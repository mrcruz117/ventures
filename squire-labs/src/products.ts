import type { Tincture } from "./crest.ts";

export type Icon = "deck" | "plane" | "box" | "letter" | "glass" | "bolt" | "tag";

export interface Product {
  name: string;
  line: string;
  blazon: string;
  tincture: Tincture;
  icon: Icon;
  url?: string;
}

export const products: readonly Product[] = [
  { name: "Deckwright", line: "Permit plans for decks and sheds, without hiring a drafter.", blazon: "Tenné, a deck of planks proper", tincture: "tenne", icon: "deck" },
  { name: "Owed", line: "Works out what your delayed flight owes you, and chases it.", blazon: "Azure, a paper aeroplane, late", tincture: "azure", icon: "plane" },
  { name: "Claimback", line: "Finds the reimbursements Amazon owes sellers for lost and damaged stock.", blazon: "Or, a parcel returned", tincture: "or", icon: "box" },
  { name: "Basis", line: "A calm, clear reply to an IRS underreporting letter.", blazon: "Sable, a letter answered", tincture: "sable", icon: "letter" },
  { name: "Guilty Party", line: "A murder mystery party game. Everyone’s a suspect. One of you did it.", blazon: "Gules, a magnifying glass, suspicious", tincture: "gules", icon: "glass" },
  { name: "Loadsheet", line: "Checks whether your electrical panel can take an EV charger.", blazon: "Purpure, a thunderbolt within limits", tincture: "purpure", icon: "bolt" },
  { name: "Batchmark", line: "Labels for soap and skincare makers, ingredient list and all.", blazon: "Vert, a label honestly worded", tincture: "vert", icon: "tag" },
];
