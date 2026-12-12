import type { Prisma } from "@prisma/client";
import { isEarlierSemester } from "./academic-records";
import { calculateCGPA } from "./calculator";

export interface ChronologicalSemesterSnapshot {
  id: string;
  yearLevel: number;
  semester: number;
  totalQualityPoints: number;
  totalCreditUnits: number;
  cgpa: number;
}

export interface LaterSemesterCgpaUpdate {
  id: string;
  yearLevel: number;
  semester: number;
  previousCgpa: number;
  newCgpa: number;
}

/**
 * Pure calculation for chronologically ordered semesters:
 * computes the updated CGPA for every semester after `pivot` (or all semesters if omitted).
 */
export function computeLaterSemesterCgpaUpdates(
  records: readonly ChronologicalSemesterSnapshot[],
  pivot?: { yearLevel: number; semester: number },
): LaterSemesterCgpaUpdate[] {
  const sorted = [...records].sort((a, b) => {
    if (a.yearLevel !== b.yearLevel) {
      return a.yearLevel - b.yearLevel;
    }
    return a.semester - b.semester;
  });

  const updates: LaterSemesterCgpaUpdate[] = [];
  const accumulatedPrevious: Array<{
    totalQualityPoints: number;
    totalCreditUnits: number;
  }> = [];

  for (const record of sorted) {
    const newCgpa = calculateCGPA(
      {
        totalQualityPoints: record.totalQualityPoints,
        totalCreditUnits: record.totalCreditUnits,
      },
      accumulatedPrevious,
    );

    const shouldInclude =
      !pivot || isEarlierSemester(pivot, { yearLevel: record.yearLevel, semester: record.semester });

    if (shouldInclude) {
      updates.push({
        id: record.id,
        yearLevel: record.yearLevel,
        semester: record.semester,
        previousCgpa: record.cgpa,
        newCgpa,
      });
    }

    accumulatedPrevious.push({
      totalQualityPoints: record.totalQualityPoints,
      totalCreditUnits: record.totalCreditUnits,
    });
  }

  return updates;
}

/**
 * Reusable database helper to recalculate and persist CGPA for all semesters
 * chronologically after `pivot` (or all semesters for the user if `pivot` is omitted).
 */
export async function recalculateLaterSemesters(
  tx: Prisma.TransactionClient,
  userId: string,
  pivot?: { yearLevel: number; semester: number },
): Promise<LaterSemesterCgpaUpdate[]> {
  const records = await tx.semesterRecord.findMany({
    where: { userId },
    select: {
      id: true,
      yearLevel: true,
      semester: true,
      totalQualityPoints: true,
      totalCreditUnits: true,
      cgpa: true,
    },
    orderBy: [{ yearLevel: "asc" }, { semester: "asc" }],
  });

  const updates = computeLaterSemesterCgpaUpdates(records, pivot);

  for (const update of updates) {
    if (update.newCgpa !== update.previousCgpa) {
      await tx.semesterRecord.update({
        where: { id: update.id },
        data: { cgpa: update.newCgpa },
      });
    }
  }

  return updates;
}
