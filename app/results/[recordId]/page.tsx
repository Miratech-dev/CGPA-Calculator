import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { DownloadPdfButton } from "@/components/DownloadPdfButton";
import {
  formatSemesterLabel,
  parseCalculationMode,
  type SemesterNumber,
  summarizePreviousSemesters,
  type YearLevel,
} from "@/lib/academic-records";
import { requireSessionUser } from "@/lib/auth";
import { formatGPA } from "@/lib/calculator";
import { prisma } from "@/lib/prisma";

interface ResultsPageProps {
  params: Promise<{
    recordId: string;
  }>;
  searchParams: Promise<{
    mode?: string;
  }>;
}

export default async function ResultsPage({
  params,
  searchParams,
}: ResultsPageProps) {
  const user = await requireSessionUser();
  const [{ recordId }, query] = await Promise.all([params, searchParams]);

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
    notFound();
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

  const mode = parseCalculationMode(query.mode) ?? "cgpa";
  const isCgpaMode = mode === "cgpa";

  const previousSummary = summarizePreviousSemesters(
    allRecords,
    record.yearLevel as YearLevel,
    record.semester as SemesterNumber,
  );

  const cumulativeCreditUnits =
    previousSummary.totalCreditUnits + record.totalCreditUnits;
  const cumulativeQualityPoints =
    previousSummary.totalQualityPoints + record.totalQualityPoints;

  const semesterLabel = formatSemesterLabel(record.semester as SemesterNumber);
  const editHref = `/calculate?mode=${mode}&year=${record.yearLevel}&semester=${record.semester}`;

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#eef2ff_0%,_#f8fafc_45%,_#f8fafc_100%)]">
      <AppHeader user={user} activePath="/calculate" />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <Breadcrumbs
          backHref={editHref}
          backLabel="Edit Courses"
          items={[
            { label: "Dashboard", href: "/dashboard" },
            {
              label: isCgpaMode ? "Calculate CGPA" : "Calculate GPA",
              href: `/select?mode=${mode}&year=${record.yearLevel}&semester=${record.semester}`,
            },
            { label: `Year ${record.yearLevel} · ${semesterLabel}`, href: editHref },
            { label: "Results" },
          ]}
        />

        <div className="space-y-6">
          <div
            role="status"
            className="flex flex-col gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-sm text-emerald-950 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white"
              >
                &#10003;
              </span>
              <span className="font-semibold">Saved to your CGPA History</span>
            </div>
            <Link
              href="/history"
              className="text-xs font-semibold text-emerald-800 underline hover:text-emerald-950 sm:text-sm"
            >
              View CGPA History &rarr;
            </Link>
          </div>

          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-col gap-4 border-b border-slate-100 pb-6 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                      isCgpaMode
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-indigo-50 text-indigo-700"
                    }`}
                  >
                    {isCgpaMode ? "CGPA Results" : "GPA Results"}
                  </span>
                  <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-semibold text-slate-700">
                    Year {record.yearLevel} &middot; {semesterLabel}
                  </span>
                </div>

                <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  Academic Results Summary
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  {user.fullName} &middot; {user.department} &middot; {user.faculty}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  href={editHref}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Edit Courses
                </Link>
                <DownloadPdfButton
                  recordId={record.id}
                  fallbackFilename={`year${record.yearLevel}-sem${record.semester}-report.pdf`}
                />
              </div>
            </div>

            <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    <th
                      scope="col"
                      className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600"
                    >
                      Course Code/Title
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-600"
                    >
                      Credit Unit
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-600"
                    >
                      Grade
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-600"
                    >
                      Grade Point
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-600"
                    >
                      Quality Point
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {record.courses.map((course) => (
                    <tr key={course.id}>
                      <td className="px-4 py-3 text-sm font-medium text-slate-900">
                        {course.codeOrTitle}
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-slate-700">
                        {course.creditUnit}
                      </td>
                      <td className="px-4 py-3 text-center text-sm font-semibold text-slate-900">
                        {course.grade}
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-slate-700">
                        {course.gradePoint}
                      </td>
                      <td className="px-4 py-3 text-right text-sm font-semibold text-slate-900">
                        {course.qualityPoint}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-indigo-200 bg-indigo-50/70">
                  <tr>
                    <th
                      scope="row"
                      className="px-4 py-3.5 text-left text-sm font-bold text-indigo-950"
                    >
                      Total
                    </th>
                    <td className="px-4 py-3.5 text-right text-sm font-bold text-indigo-950">
                      {record.totalCreditUnits}
                    </td>
                    <td className="px-4 py-3.5 text-center text-sm text-indigo-900">
                      &mdash;
                    </td>
                    <td className="px-4 py-3.5 text-right text-sm text-indigo-900">
                      &mdash;
                    </td>
                    <td className="px-4 py-3.5 text-right text-sm font-bold text-indigo-950">
                      {record.totalQualityPoints}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div
                className={`rounded-2xl border border-indigo-200 bg-indigo-50/70 p-5 ${
                  isCgpaMode ? "lg:col-span-4" : "lg:col-span-12"
                }`}
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
                  Semester GPA
                </p>
                <p className="mt-2 text-3xl font-bold text-indigo-950">
                  {formatGPA(record.gpa)}
                </p>
                <p className="mt-1 text-xs text-indigo-800">
                  {record.totalQualityPoints} quality points / {record.totalCreditUnits}{" "}
                  credit units
                </p>
              </div>

              {isCgpaMode ? (
                <>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 lg:col-span-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                      Cumulative Totals
                    </p>
                    <dl className="mt-3 space-y-2 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-slate-600">Previous Totals:</dt>
                        <dd className="font-semibold text-slate-900">
                          {previousSummary.count > 0
                            ? `${previousSummary.totalQualityPoints} QP / ${previousSummary.totalCreditUnits} CU`
                            : "0 QP / 0 CU"}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-slate-600">Current Semester:</dt>
                        <dd className="font-semibold text-slate-900">
                          {record.totalQualityPoints} QP / {record.totalCreditUnits} CU
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-2">
                        <dt className="font-semibold text-slate-900">New Cumulative:</dt>
                        <dd className="font-bold text-indigo-700">
                          {cumulativeQualityPoints} QP / {cumulativeCreditUnits} CU
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="flex flex-col justify-between rounded-2xl border-2 border-emerald-400 bg-emerald-50 p-5 shadow-xs lg:col-span-4">
                    <div>
                      <span className="inline-flex rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                        Cumulative CGPA
                      </span>
                      <p className="mt-2.5 text-4xl font-extrabold tracking-tight text-emerald-950">
                        {formatGPA(record.cgpa)}
                      </p>
                    </div>
                    <p className="mt-2 text-xs font-medium text-emerald-800">
                      Calculated across {previousSummary.count + 1} semester
                      {previousSummary.count === 0 ? "" : "s"} ({cumulativeQualityPoints}{" "}
                      / {cumulativeCreditUnits})
                    </p>
                  </div>
                </>
              ) : null}
            </div>

            <div className="mt-6 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <Link
                  href="/dashboard"
                  className="font-semibold text-slate-600 hover:text-slate-900"
                >
                  &larr; Back to Dashboard
                </Link>
                {!isCgpaMode ? (
                  <Link
                    href={`/results/${record.id}?mode=cgpa`}
                    className="font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    View CGPA Summary &rarr;
                  </Link>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  href={`/select?mode=${mode}`}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Calculate Another Semester
                </Link>
                <Link
                  href="/history"
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  CGPA History
                </Link>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
