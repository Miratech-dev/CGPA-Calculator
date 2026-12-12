import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { SemesterSelector } from "@/components/SemesterSelector";
import {
  parseCalculationMode,
  parseSemesterNumber,
  parseYearLevel,
} from "@/lib/academic-records";
import { requireSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface SelectPageProps {
  searchParams: Promise<{
    mode?: string;
    year?: string;
    semester?: string;
  }>;
}

export default async function SelectPage({ searchParams }: SelectPageProps) {
  const user = await requireSessionUser();
  const params = await searchParams;

  const mode = parseCalculationMode(params.mode);
  if (!mode) {
    redirect("/dashboard");
  }

  const initialYear = parseYearLevel(params.year) ?? 1;
  const initialSemester = parseSemesterNumber(params.semester) ?? 1;

  const storedRecords = await prisma.semesterRecord.findMany({
    where: { userId: user.id },
    select: {
      yearLevel: true,
      semester: true,
      totalQualityPoints: true,
      totalCreditUnits: true,
    },
    orderBy: [{ yearLevel: "asc" }, { semester: "asc" }],
  });

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#eef2ff_0%,_#f8fafc_45%,_#f8fafc_100%)]">
      <AppHeader user={user} activePath="/select" />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <Breadcrumbs
          backHref="/dashboard"
          backLabel="Back to Dashboard"
          items={[
            { label: "Dashboard", href: "/dashboard" },
            { label: mode === "cgpa" ? "Calculate CGPA" : "Calculate GPA" },
          ]}
        />

        <SemesterSelector
          mode={mode}
          initialYear={initialYear}
          initialSemester={initialSemester}
          storedRecords={storedRecords}
        />
      </main>
    </div>
  );
}

