"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  type CalculationMode,
  formatSemesterLabel,
  SEMESTERS,
  type SemesterNumber,
  type StoredSemesterSummary,
  summarizePreviousSemesters,
  YEAR_LEVELS,
  type YearLevel,
} from "@/lib/academic-records";

interface SemesterSelectorProps {
  mode: CalculationMode;
  initialYear: YearLevel;
  initialSemester: SemesterNumber;
  storedRecords: StoredSemesterSummary[];
}

export function SemesterSelector({
  mode,
  initialYear,
  initialSemester,
  storedRecords,
}: SemesterSelectorProps) {
  const router = useRouter();
  const [selectedYear, setSelectedYear] = useState<YearLevel>(initialYear);
  const [selectedSemester, setSelectedSemester] =
    useState<SemesterNumber>(initialSemester);

  const storedKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const record of storedRecords) {
      keys.add(`${record.yearLevel}-${record.semester}`);
    }
    return keys;
  }, [storedRecords]);

  const previousSummary = useMemo(
    () => summarizePreviousSemesters(storedRecords, selectedYear, selectedSemester),
    [storedRecords, selectedYear, selectedSemester],
  );

  const hasCurrentRecord = storedKeys.has(`${selectedYear}-${selectedSemester}`);
  const isFirstSemesterSlot = selectedYear === 1 && selectedSemester === 1;

  function handleContinue() {
    router.push(
      `/calculate?mode=${mode}&year=${selectedYear}&semester=${selectedSemester}`,
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                mode === "cgpa"
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-indigo-50 text-indigo-700"
              }`}
            >
              {mode === "cgpa" ? "Calculate CGPA" : "Calculate GPA"}
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              Select Year &amp; Semester
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {mode === "gpa"
                ? "GPA is calculated for one semester only."
                : "CGPA is calculated across semesters using stored previous totals."}
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 self-start sm:self-auto">
            <Link
              href={`/select?mode=gpa&year=${selectedYear}&semester=${selectedSemester}`}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === "gpa"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              GPA Mode
            </Link>
            <Link
              href={`/select?mode=cgpa&year=${selectedYear}&semester=${selectedSemester}`}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === "cgpa"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              CGPA Mode
            </Link>
          </div>
        </div>

        <div className="mt-6 space-y-6">
          <div>
            <div className="flex items-center justify-between">
              <span
                id="year-level-label"
                className="text-sm font-semibold text-slate-900"
              >
                Year Level
              </span>
              <span className="text-xs text-slate-500">Year 1 – Year 8</span>
            </div>

            <div
              role="radiogroup"
              aria-labelledby="year-level-label"
              className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4"
            >
              {YEAR_LEVELS.map((year) => {
                const isSelected = selectedYear === year;
                const hasYearRecord =
                  storedKeys.has(`${year}-1`) || storedKeys.has(`${year}-2`);

                return (
                  <button
                    key={year}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setSelectedYear(year)}
                    className={`flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-3 text-left text-sm font-semibold transition ${
                      isSelected
                        ? "border-indigo-600 bg-indigo-50 text-indigo-800 ring-2 ring-indigo-500/20"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <span>Year {year}</span>
                    {hasYearRecord ? (
                      <span
                        title="Has saved semester record"
                        className="h-2 w-2 rounded-full bg-emerald-500"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span
                id="semester-label"
                className="text-sm font-semibold text-slate-900"
              >
                Semester
              </span>
              <span className="text-xs text-slate-500">
                Each year has exactly two semesters
              </span>
            </div>

            <div
              role="radiogroup"
              aria-labelledby="semester-label"
              className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2"
            >
              {SEMESTERS.map((semester) => {
                const isSelected = selectedSemester === semester;
                const isSaved = storedKeys.has(`${selectedYear}-${semester}`);

                return (
                  <button
                    key={semester}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setSelectedSemester(semester)}
                    className={`flex cursor-pointer items-center justify-between rounded-xl border px-4 py-3.5 text-left transition ${
                      isSelected
                        ? "border-indigo-600 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-500/20"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <div>
                      <span className="block text-sm font-semibold">
                        {formatSemesterLabel(semester)}
                      </span>
                      <span className="block text-xs text-slate-500">
                        Year {selectedYear} &middot; Semester {semester}
                      </span>
                    </div>

                    {isSaved ? (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        Saved
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {hasCurrentRecord ? (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-sm text-indigo-900">
              A record already exists for{" "}
              <span className="font-semibold">
                Year {selectedYear}, {formatSemesterLabel(selectedSemester)}
              </span>
              . Continuing will let you review or update it.
            </div>
          ) : null}

          {mode === "cgpa" ? (
            previousSummary.count === 0 ? (
              <div
                role="status"
                className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
              >
                <p className="font-semibold">
                  No previous records found. This will be treated as your first semester.
                </p>
                <p className="mt-1 text-amber-800">
                  You can continue with Year {selectedYear},{" "}
                  {formatSemesterLabel(selectedSemester)} now, or go back and add
                  earlier semesters first.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2.5">
                  <Link
                    href="/dashboard"
                    className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100/70"
                  >
                    &larr; Go back to Dashboard
                  </Link>
                  {!isFirstSemesterSlot ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedYear(1);
                        setSelectedSemester(1);
                      }}
                      className="cursor-pointer rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-800"
                    >
                      Start at Year 1, 1st Semester
                    </button>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 text-sm text-emerald-950">
                <p className="font-semibold">
                  Found {previousSummary.count} earlier semester
                  {previousSummary.count === 1 ? "" : "s"} stored
                </p>
                <p className="mt-1 text-emerald-800">
                  Previous totals included in CGPA:{" "}
                  <span className="font-semibold">
                    {previousSummary.totalCreditUnits} credit units
                  </span>{" "}
                  and{" "}
                  <span className="font-semibold">
                    {previousSummary.totalQualityPoints} quality points
                  </span>
                  .
                </p>
              </div>
            )
          ) : null}
        </div>

        <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            &larr; Back to Dashboard
          </Link>

          <button
            type="button"
            onClick={handleContinue}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            <span>Continue</span>
            <span aria-hidden="true">&rarr;</span>
          </button>
        </div>
      </section>
    </div>
  );
}

