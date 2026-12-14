export type Tincture = "gules" | "azure" | "vert" | "purpure" | "sable" | "or" | "tenne";

export type Icon = "deck" | "plane" | "box" | "letter" | "glass" | "bolt" | "tag";

export interface Product {
  name: string;
  line: string;
  tincture: Tincture;
  icon: Icon;
  url?: string;
}

export const products: readonly Product[] = [
  { name: "Deckwright", line: "Permit plans for decks and sheds, without hiring a drafter.", tincture: "tenne", icon: "deck" },
  { name: "Owed", line: "Works out what your delayed flight owes you, and chases it.", tincture: "azure", icon: "plane" },
  { name: "Claimback", line: "Finds the reimbursements Amazon owes sellers for lost and damaged stock.", tincture: "or", icon: "box" },
  { name: "Basis", line: "A calm, clear reply to an IRS underreporting letter.", tincture: "sable", icon: "letter" },
  { name: "Guilty Party", line: "A murder mystery party game. Everyone’s a suspect. One of you did it.", tincture: "gules", icon: "glass" },
  { name: "Loadsheet", line: "Checks whether your electrical panel can take an EV charger.", tincture: "purpure", icon: "bolt" },
  { name: "Batchmark", line: "Labels for soap and skincare makers, ingredient list and all.", tincture: "vert", icon: "tag" },
];
