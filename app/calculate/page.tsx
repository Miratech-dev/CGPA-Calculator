import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { CourseInputForm } from "@/components/CourseInputForm";
import {
  formatSemesterLabel,
  parseCalculationMode,
  parseSemesterNumber,
  parseYearLevel,
  summarizePreviousSemesters,
} from "@/lib/academic-records";
import { requireSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface CalculatePageProps {
  searchParams: Promise<{
    mode?: string;
    year?: string;
    semester?: string;
  }>;
}

export default async function CalculatePage({ searchParams }: CalculatePageProps) {
  const user = await requireSessionUser();
  const params = await searchParams;

  const mode = parseCalculationMode(params.mode);
  const year = parseYearLevel(params.year);
  const semester = parseSemesterNumber(params.semester);

  if (!mode) {
    redirect("/dashboard");
  }
  if (!year || !semester) {
    redirect(`/select?mode=${mode}`);
  }

  const [existingRecord, allStoredRecords] = await Promise.all([
    prisma.semesterRecord.findFirst({
      where: {
        userId: user.id,
        yearLevel: year,
        semester,
      },
      include: {
        courses: {
          select: {
            codeOrTitle: true,
            creditUnit: true,
            grade: true,
          },
          orderBy: { id: "asc" },
        },
      },
    }),
    prisma.semesterRecord.findMany({
      where: { userId: user.id },
      select: {
        yearLevel: true,
        semester: true,
        totalQualityPoints: true,
        totalCreditUnits: true,
      },
      orderBy: [{ yearLevel: "asc" }, { semester: "asc" }],
    }),
  ]);

  const previousSummary = summarizePreviousSemesters(
    allStoredRecords,
    year,
    semester,
  );

  const modeLabel = mode === "cgpa" ? "Calculate CGPA" : "Calculate GPA";
  const semesterLabel = formatSemesterLabel(semester);
  const selectHref = `/select?mode=${mode}&year=${year}&semester=${semester}`;

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#eef2ff_0%,_#f8fafc_45%,_#f8fafc_100%)]">
      <AppHeader user={user} activePath="/calculate" />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <Breadcrumbs
          backHref={selectHref}
          backLabel="Back to Year & Semester"
          items={[
            { label: "Dashboard", href: "/dashboard" },
            { label: modeLabel, href: selectHref },
            { label: `Year ${year} · ${semesterLabel}` },
            { label: "Course Input" },
          ]}
        />

        <CourseInputForm
          mode={mode}
          yearLevel={year}
          semester={semester}
          hasExistingRecord={Boolean(existingRecord)}
          initialCourses={existingRecord?.courses.map((course) => ({
            codeOrTitle: course.codeOrTitle,
            creditUnit: String(course.creditUnit),
            grade: course.grade,
          }))}
          earlierSummary={{
            count: previousSummary.count,
            totalCreditUnits: previousSummary.totalCreditUnits,
            totalQualityPoints: previousSummary.totalQualityPoints,
          }}
        />
      </main>
    </div>
  );
}
