/**
 * Backend-only grade point configuration.
 * Grade points must live exclusively on the server and never be exposed or duplicated in client code.
 */
export const GRADE_POINTS = {
  A: 5,
  B: 4,
  C: 3,
  D: 2,
  E: 1,
  F: 0,
} as const;

export type Grade = keyof typeof GRADE_POINTS;

