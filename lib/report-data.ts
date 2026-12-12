import {
  type SemesterNumber,
  summarizePreviousSemesters,
  type YearLevel,
} from "./academic-records";
import type { SessionUser } from "./auth";
import type { PdfReportInput } from "./pdf-report";
import { prisma } from "./prisma";
import { fetchRemotePhotoBuffer } from "./uploads";

export type SemesterReportInput = PdfReportInput;

export interface AuthorizedReportData {
  reportInput: SemesterReportInput;
  filenameBase: string;
}

/**
 * Loads a semester record and its previous cumulative totals only if it belongs to `user.id`.
 */
export async function getAuthorizedSemesterReportData(
  recordId: string,
  user: SessionUser,
): Promise<AuthorizedReportData | null> {
  const record = await prisma.semesterRecord.findFirst({
    where: {
      id: recordId,
      userId: user.id,
    },
    include: {
      courses: {
        orderBy: { id: "asc" },
      },
    },
  });

  if (!record) {
    return null;
  }

  const allRecords = await prisma.semesterRecord.findMany({
    where: { userId: user.id },
    select: {
      yearLevel: true,
      semester: true,
      totalQualityPoints: true,
      totalCreditUnits: true,
    },
    orderBy: [{ yearLevel: "asc" }, { semester: "asc" }],
  });

  const previousSummary = summarizePreviousSemesters(
    allRecords,
    record.yearLevel as YearLevel,
    record.semester as SemesterNumber,
  );

  const safeStudentSlug =
    user.fullName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32) || "student";

  const photo = await fetchRemotePhotoBuffer(user.photoPath);

  return {
    filenameBase: `${safeStudentSlug}-year${record.yearLevel}-sem${record.semester}-report`,
    reportInput: {
      student: {
        fullName: user.fullName,
        department: user.department,
        faculty: user.faculty,
        photo,
      },
      record: {
        yearLevel: record.yearLevel,
        semester: record.semester,
        totalCreditUnits: record.totalCreditUnits,
        totalQualityPoints: record.totalQualityPoints,
        gpa: record.gpa,
        cgpa: record.cgpa,
        updatedAt: record.updatedAt,
        courses: record.courses.map((course) => ({
          codeOrTitle: course.codeOrTitle,
          creditUnit: course.creditUnit,
          grade: course.grade,
          gradePoint: course.gradePoint,
          qualityPoint: course.qualityPoint,
        })),
      },
      previousTotals: {
        count: previousSummary.count,
        totalCreditUnits: previousSummary.totalCreditUnits,
        totalQualityPoints: previousSummary.totalQualityPoints,
      },
    },
  };
}
