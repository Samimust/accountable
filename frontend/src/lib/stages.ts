// One place for the stage → colour mapping, reused on the board, the funnel
// and deal badges (spec §2.7). Darkened inks are used for text/marks on white.

export const STAGES = [
  "New",
  "Qualified",
  "Proposal",
  "Negotiation",
  "Won",
  "Lost",
] as const;

export type Stage = (typeof STAGES)[number];

export const OPEN_STAGES: Stage[] = [
  "New",
  "Qualified",
  "Proposal",
  "Negotiation",
];

export const DEFAULT_PROBABILITY: Record<Stage, number> = {
  New: 10,
  Qualified: 25,
  Proposal: 50,
  Negotiation: 75,
  Won: 100,
  Lost: 0,
};

// Ink (darkened) colours for small marks and text on white.
export const STAGE_COLOR: Record<Stage, string> = {
  New: "var(--green-ink)",
  Qualified: "var(--coral-ink)",
  Proposal: "var(--cerulean-ink)",
  Negotiation: "var(--marigold-ink)",
  Won: "var(--green-ink)",
  Lost: "var(--raspberry-ink)",
};

export function isOpen(stage: Stage): boolean {
  return OPEN_STAGES.includes(stage);
}
