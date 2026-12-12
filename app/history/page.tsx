import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { type HistoryCardItem, HistoryList } from "@/components/HistoryList";
import {
  formatSemesterLabel,
  type SemesterNumber,
} from "@/lib/academic-records";
import { requireSessionUser } from "@/lib/auth";
import { formatGPA } from "@/lib/calculator";
import { prisma } from "@/lib/prisma";

function formatUpdatedDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

export default async function HistoryPage() {
  const user = await requireSessionUser();

  const records = await prisma.semesterRecord.findMany({
    where: { userId: user.id },
    include: {
      _count: {
        select: { courses: true },
      },
    },
    orderBy: [{ yearLevel: "asc" }, { semester: "asc" }],
  });

  const items: HistoryCardItem[] = records.map((record) => ({
    id: record.id,
    yearLevel: record.yearLevel,
    semester: record.semester,
    title: `Year ${record.yearLevel} - ${formatSemesterLabel(
      record.semester as SemesterNumber,
    )}`,
    gpaDisplay: formatGPA(record.gpa),
    cgpaDisplay: formatGPA(record.cgpa),
    totalCreditUnits: record.totalCreditUnits,
    totalQualityPoints: record.totalQualityPoints,
    courseCount: record._count.courses,
    updatedAtDisplay: formatUpdatedDate(record.updatedAt),
  }));

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#eef2ff_0%,_#f8fafc_45%,_#f8fafc_100%)]">
      <AppHeader user={user} activePath="/history" />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <Breadcrumbs
          backHref="/dashboard"
          backLabel="Back to Dashboard"
          items={[
            { label: "Dashboard", href: "/dashboard" },
            { label: "CGPA History" },
          ]}
        />

        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6 flex flex-col gap-3 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                CGPA History
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Your saved semesters in chronological order. Updating or deleting
                any semester automatically recalculates all later semesters.
              </p>
            </div>

            {items.length > 0 ? (
              <Link
                href="/select?mode=cgpa"
                className="inline-flex shrink-0 items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                + Add Semester
              </Link>
            ) : null}
          </div>

          <HistoryList records={items} />
        </section>
      </main>
    </div>
  );
}
