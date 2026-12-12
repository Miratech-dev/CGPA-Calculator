import { NextResponse } from "next/server";
import {
  isEarlierSemester,
  parseCalculationMode,
  parseSemesterNumber,
  parseYearLevel,
} from "@/lib/academic-records";
import { getSessionUser } from "@/lib/auth";
import { calculateSemesterAndCGPA } from "@/lib/calculator";
import { type RawCourseRow, validateCourseRows } from "@/lib/course-validation";
import { prisma } from "@/lib/prisma";
import { recalculateLaterSemesters } from "@/lib/recalculate";

interface CalculateRequestBody {
  mode?: unknown;
  yearLevel?: unknown;
  semester?: unknown;
  courses?: unknown;
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }

  let body: CalculateRequestBody;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { error: "Invalid request payload." },
        { status: 400 },
      );
    }
    body = parsed as CalculateRequestBody;
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 },
    );
  }

  const mode = parseCalculationMode(body.mode) ?? "gpa";
  const yearLevel = parseYearLevel(body.yearLevel);
  const semester = parseSemesterNumber(body.semester);

  if (!yearLevel || !semester) {
    return NextResponse.json(
      { error: "Please select a valid Year (1–8) and Semester (1 or 2)." },
      { status: 400 },
    );
  }

  const validation = validateCourseRows(body.courses as RawCourseRow[]);
  if (!validation.valid) {
    return NextResponse.json(
      {
        error: validation.formError ?? "Invalid course entries.",
        rowErrors: validation.rowErrors,
      },
      { status: 400 },
    );
  }

  try {
    const savedRecord = await prisma.$transaction(async (tx) => {
      const existingRecords = await tx.semesterRecord.findMany({
        where: { userId: user.id },
        select: {
          id: true,
          yearLevel: true,
          semester: true,
          totalQualityPoints: true,
          totalCreditUnits: true,
          gpa: true,
          cgpa: true,
        },
        orderBy: [{ yearLevel: "asc" }, { semester: "asc" }],
      });

      const earlierRecords = existingRecords.filter((record) =>
        isEarlierSemester(record, { yearLevel, semester }),
      );

      const calculated = calculateSemesterAndCGPA(
        validation.courses,
        earlierRecords,
      );

      const currentExisting = existingRecords.find(
        (record) =>
          record.yearLevel === yearLevel && record.semester === semester,
      );

      let upsertedId: string;

      if (currentExisting) {
        await tx.course.deleteMany({
          where: { semesterRecordId: currentExisting.id },
        });

        const updated = await tx.semesterRecord.update({
          where: { id: currentExisting.id },
          data: {
            totalQualityPoints: calculated.totalQualityPoints,
            totalCreditUnits: calculated.totalCreditUnits,
            gpa: calculated.gpa,
            cgpa: calculated.cgpa,
            courses: {
              create: calculated.courses.map((course) => ({
                codeOrTitle: course.codeOrTitle,
                creditUnit: course.creditUnit,
                grade: course.grade,
                gradePoint: course.gradePoint,
                qualityPoint: course.qualityPoint,
              })),
            },
          },
          select: { id: true, gpa: true, cgpa: true },
        });

        upsertedId = updated.id;
      } else {
        const created = await tx.semesterRecord.create({
          data: {
            userId: user.id,
            yearLevel,
            semester,
            totalQualityPoints: calculated.totalQualityPoints,
            totalCreditUnits: calculated.totalCreditUnits,
            gpa: calculated.gpa,
            cgpa: calculated.cgpa,
            courses: {
              create: calculated.courses.map((course) => ({
                codeOrTitle: course.codeOrTitle,
                creditUnit: course.creditUnit,
                grade: course.grade,
                gradePoint: course.gradePoint,
                qualityPoint: course.qualityPoint,
              })),
            },
          },
          select: { id: true, gpa: true, cgpa: true },
        });

        upsertedId = created.id;
      }

      // Recompute CGPA for any chronologically later semesters if an earlier semester was added/updated.
      await recalculateLaterSemesters(tx, user.id, { yearLevel, semester });

      return {
        id: upsertedId,
        mode,
        yearLevel,
        semester,
        totalQualityPoints: calculated.totalQualityPoints,
        totalCreditUnits: calculated.totalCreditUnits,
        gpa: calculated.gpa,
        cgpa: calculated.cgpa,
      };
    });

    return NextResponse.json(
      {
        recordId: savedRecord.id,
        record: savedRecord,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Failed to calculate and save semester record:", error);
    return NextResponse.json(
      { error: "Unable to save semester calculation. Please try again." },
      { status: 500 },
    );
  }
}

