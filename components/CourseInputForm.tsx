"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import {
  type CalculationMode,
  formatSemesterLabel,
  type SemesterNumber,
  type YearLevel,
} from "@/lib/academic-records";
import {
  COURSE_GRADES,
  type CourseRowError,
  MAX_COURSES_PER_SEMESTER,
  MAX_CREDIT_UNIT,
  MIN_CREDIT_UNIT,
  type RawCourseRow,
  validateCourseRows,
} from "@/lib/course-validation";
import { useToast } from "./ToastProvider";

interface CourseInputFormProps {
  mode: CalculationMode;
  yearLevel: YearLevel;
  semester: SemesterNumber;
  initialCourses?: RawCourseRow[];
  hasExistingRecord?: boolean;
  earlierSummary?: {
    count: number;
    totalCreditUnits: number;
    totalQualityPoints: number;
  };
}

interface CourseRowState extends RawCourseRow {
  id: string;
}

function createEmptyRow(seed: number): CourseRowState {
  return {
    id: `row-${Date.now()}-${seed}-${Math.random().toString(36).slice(2, 6)}`,
    codeOrTitle: "",
    creditUnit: "",
    grade: "",
  };
}

function buildInitialRows(initialCourses?: RawCourseRow[]): CourseRowState[] {
  const mapped: CourseRowState[] = (initialCourses ?? []).map((course, idx) => ({
    id: `initial-${idx}`,
    codeOrTitle: course.codeOrTitle,
    creditUnit: String(course.creditUnit),
    grade: course.grade,
  }));

  while (mapped.length < 5) {
    mapped.push(createEmptyRow(mapped.length));
  }

  return mapped;
}

interface CalculateApiResponse {
  recordId?: string;
  error?: string;
  rowErrors?: Record<number, CourseRowError>;
}

export function CourseInputForm({
  mode,
  yearLevel,
  semester,
  initialCourses,
  hasExistingRecord = false,
  earlierSummary,
}: CourseInputFormProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [rows, setRows] = useState<CourseRowState[]>(() =>
    buildInitialRows(initialCourses),
  );
  const [rowErrors, setRowErrors] = useState<Record<number, CourseRowError>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const semesterLabel = formatSemesterLabel(semester);
  const selectHref = `/select?mode=${mode}&year=${yearLevel}&semester=${semester}`;

  function clearRowFieldError(rowIndex: number, field: keyof CourseRowError) {
    setFormError(null);
    setRowErrors((prev) => {
      const current = prev[rowIndex];
      if (!current || !current[field]) return prev;
      const updatedRow = { ...current };
      delete updatedRow[field];
      const next = { ...prev };
      if (Object.keys(updatedRow).length === 0) {
        delete next[rowIndex];
      } else {
        next[rowIndex] = updatedRow;
      }
      return next;
    });
  }

  function handleRowChange(
    rowIndex: number,
    field: keyof RawCourseRow,
    value: string,
  ) {
    setRows((prev) =>
      prev.map((row, idx) =>
        idx === rowIndex ? { ...row, [field]: value } : row,
      ),
    );
    clearRowFieldError(rowIndex, field);
  }

  function handleAddRow() {
    if (rows.length >= MAX_COURSES_PER_SEMESTER) {
      showToast(
        `Maximum of ${MAX_COURSES_PER_SEMESTER} courses per semester reached.`,
        "error",
      );
      return;
    }
    setRows((prev) => [...prev, createEmptyRow(prev.length)]);
  }

  function handleDeleteRow(rowIndex: number) {
    setRows((prev) => prev.filter((_, idx) => idx !== rowIndex));
    setRowErrors((prev) => {
      const next: Record<number, CourseRowError> = {};
      for (const [key, value] of Object.entries(prev)) {
        const idx = Number(key);
        if (idx < rowIndex) {
          next[idx] = value;
        } else if (idx > rowIndex) {
          next[idx - 1] = value;
        }
      }
      return next;
    });
    setFormError(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const payloadRows: RawCourseRow[] = rows.map((row) => ({
      codeOrTitle: row.codeOrTitle,
      creditUnit: row.creditUnit,
      grade: row.grade,
    }));

    const validation = validateCourseRows(payloadRows);
    if (!validation.valid) {
      setRowErrors(validation.rowErrors);
      const message =
        validation.formError ?? "Please check the highlighted course rows.";
      setFormError(message);
      showToast(message, "error");
      return;
    }

    setRowErrors({});
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/records/calculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          yearLevel,
          semester,
          courses: payloadRows,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as CalculateApiResponse;

      if (!response.ok || !data.recordId) {
        if (data.rowErrors) {
          setRowErrors(data.rowErrors);
        }
        const message =
          data.error ?? "Unable to calculate and save semester courses.";
        setFormError(message);
        showToast(message, "error");
        return;
      }

      showToast("Semester saved and calculated successfully!", "success");
      router.push(`/results/${data.recordId}?mode=${mode}`);
      router.refresh();
    } catch {
      const message = "Network error while saving courses. Please try again.";
      setFormError(message);
      showToast(message, "error");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                mode === "cgpa"
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-indigo-50 text-indigo-700"
              }`}
            >
              {mode === "cgpa" ? "Calculate CGPA" : "Calculate GPA"}
            </span>
            <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-semibold text-slate-700">
              Year {yearLevel} &middot; {semesterLabel}
            </span>
          </div>

          <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900">
            Enter Semester Courses
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Add your courses, credit units (1–10), and letter grades. Empty rows
            are ignored automatically.
          </p>
        </div>

        <button
          type="button"
          onClick={handleAddRow}
          aria-label="Add course row"
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 self-start rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100 sm:self-auto"
        >
          <span aria-hidden="true" className="text-base leading-none">
            +
          </span>
          <span>Add Row</span>
        </button>
      </div>

      {hasExistingRecord ? (
        <div className="mt-5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-sm text-indigo-900">
          Loaded your saved courses for{" "}
          <span className="font-semibold">
            Year {yearLevel}, {semesterLabel}
          </span>
          . Calculating again will update this record without creating duplicates.
        </div>
      ) : null}

      {mode === "cgpa" && earlierSummary ? (
        earlierSummary.count === 0 ? (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            No previous records found before Year {yearLevel}, {semesterLabel}.
            This will be treated as your first semester for CGPA.
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-sm text-emerald-900">
            CGPA will include{" "}
            <span className="font-semibold">
              {earlierSummary.count} earlier semester
              {earlierSummary.count === 1 ? "" : "s"}
            </span>{" "}
            ({earlierSummary.totalCreditUnits} credit units,{" "}
            {earlierSummary.totalQualityPoints} quality points).
          </div>
        )
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
        {formError ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
          >
            {formError}
          </div>
        ) : null}

        <div className="overflow-x-auto rounded-xl border border-slate-200">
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
                  className="w-36 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600"
                >
                  Credit Unit
                </th>
                <th
                  scope="col"
                  className="w-36 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600"
                >
                  Grade
                </th>
                <th scope="col" className="w-20 px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    No course rows. Click &ldquo;+ Add Row&rdquo; to add a course.
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => {
                  const errors = rowErrors[index];
                  return (
                    <tr key={row.id} className="align-top">
                      <td className="min-w-52 px-4 py-3">
                        <input
                          type="text"
                          name={`course-${index}-code`}
                          aria-label={`Row ${index + 1} Course Code or Title`}
                          value={row.codeOrTitle}
                          onChange={(e) =>
                            handleRowChange(index, "codeOrTitle", e.target.value)
                          }
                          placeholder={`e.g. CSC ${yearLevel}0${index + 1}`}
                          aria-invalid={Boolean(errors?.codeOrTitle)}
                          className={`w-full rounded-xl border px-3 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none transition ${
                            errors?.codeOrTitle
                              ? "border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                              : "border-slate-300 bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20"
                          }`}
                        />
                        {errors?.codeOrTitle ? (
                          <p className="mt-1 text-xs font-medium text-rose-600">
                            {errors.codeOrTitle}
                          </p>
                        ) : null}
                      </td>

                      <td className="min-w-32 px-4 py-3">
                        <input
                          type="number"
                          name={`course-${index}-cu`}
                          aria-label={`Row ${index + 1} Credit Unit`}
                          min={MIN_CREDIT_UNIT}
                          max={MAX_CREDIT_UNIT}
                          step={1}
                          inputMode="numeric"
                          value={row.creditUnit}
                          onChange={(e) =>
                            handleRowChange(index, "creditUnit", e.target.value)
                          }
                          placeholder="1–10"
                          aria-invalid={Boolean(errors?.creditUnit)}
                          className={`w-full rounded-xl border px-3 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none transition ${
                            errors?.creditUnit
                              ? "border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                              : "border-slate-300 bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20"
                          }`}
                        />
                        {errors?.creditUnit ? (
                          <p className="mt-1 text-xs font-medium text-rose-600">
                            {errors.creditUnit}
                          </p>
                        ) : null}
                      </td>

                      <td className="min-w-32 px-4 py-3">
                        <select
                          name={`course-${index}-grade`}
                          aria-label={`Row ${index + 1} Grade`}
                          value={row.grade}
                          onChange={(e) =>
                            handleRowChange(index, "grade", e.target.value)
                          }
                          aria-invalid={Boolean(errors?.grade)}
                          className={`w-full rounded-xl border px-3 py-2 text-sm text-slate-900 outline-none transition ${
                            errors?.grade
                              ? "border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                              : "border-slate-300 bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20"
                          }`}
                        >
                          <option value="">Select</option>
                          {COURSE_GRADES.map((letter) => (
                            <option key={letter} value={letter}>
                              {letter}
                            </option>
                          ))}
                        </select>
                        {errors?.grade ? (
                          <p className="mt-1 text-xs font-medium text-rose-600">
                            {errors.grade}
                          </p>
                        ) : null}
                      </td>

                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(index)}
                          aria-label={`Delete row ${index + 1}`}
                          title="Delete row"
                          className="cursor-pointer rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={selectHref}
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              &larr; Back to Year &amp; Semester
            </Link>
            <button
              type="button"
              onClick={handleAddRow}
              className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              + Add Row
            </button>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex cursor-pointer items-center justify-center rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Calculating..." : "Calculate"}
          </button>
        </div>
      </form>
    </section>
  );
}

