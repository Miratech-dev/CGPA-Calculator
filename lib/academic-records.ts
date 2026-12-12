export const YEAR_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
export const SEMESTERS = [1, 2] as const;

export type CalculationMode = "gpa" | "cgpa";
export type YearLevel = (typeof YEAR_LEVELS)[number];
export type SemesterNumber = (typeof SEMESTERS)[number];

export interface StoredSemesterSummary {
  yearLevel: number;
  semester: number;
  totalQualityPoints: number;
  totalCreditUnits: number;
}

export interface PreviousSemesterSummary {
  count: number;
  totalQualityPoints: number;
  totalCreditUnits: number;
  earlierRecords: StoredSemesterSummary[];
}

export function parseCalculationMode(value: unknown): CalculationMode | null {
  if (value === "gpa" || value === "cgpa") {
    return value;
  }
  return null;
}

export function parseYearLevel(value: unknown): YearLevel | null {
  const num = typeof value === "number" ? value : Number(value);
  if (Number.isInteger(num) && num >= 1 && num <= 8) {
    return num as YearLevel;
  }
  return null;
}

export function parseSemesterNumber(value: unknown): SemesterNumber | null {
  const num = typeof value === "number" ? value : Number(value);
  if (num === 1 || num === 2) {
    return num;
  }
  return null;
}

export function formatSemesterLabel(semester: SemesterNumber): string {
  return semester === 1 ? "1st Semester" : "2nd Semester";
}

export function isEarlierSemester(
  candidate: { yearLevel: number; semester: number },
  target: { yearLevel: number; semester: number },
): boolean {
  if (candidate.yearLevel < target.yearLevel) {
    return true;
  }
  return (
    candidate.yearLevel === target.yearLevel &&
    candidate.semester < target.semester
  );
}

/**
 * Summarizes stored SemesterRecord entries strictly earlier than the chosen year & semester.
 */
export function summarizePreviousSemesters(
  records: readonly StoredSemesterSummary[],
  targetYear: YearLevel,
  targetSemester: SemesterNumber,
): PreviousSemesterSummary {
  const earlierRecords = records.filter((record) =>
    isEarlierSemester(record, {
      yearLevel: targetYear,
      semester: targetSemester,
    }),
  );

  let totalQualityPoints = 0;
  let totalCreditUnits = 0;

  for (const record of earlierRecords) {
    totalQualityPoints += record.totalQualityPoints;
    totalCreditUnits += record.totalCreditUnits;
  }

  return {
    count: earlierRecords.length,
    totalQualityPoints,
    totalCreditUnits,
    earlierRecords,
  };
}

