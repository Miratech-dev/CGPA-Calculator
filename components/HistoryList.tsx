"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DownloadPdfButton } from "./DownloadPdfButton";
import { useToast } from "./ToastProvider";

export interface HistoryCardItem {
  id: string;
  yearLevel: number;
  semester: number;
  title: string;
  gpaDisplay: string;
  cgpaDisplay: string;
  totalCreditUnits: number;
  totalQualityPoints: number;
  courseCount: number;
  updatedAtDisplay: string;
}

interface HistoryListProps {
  records: HistoryCardItem[];
}

export function HistoryList({ records }: HistoryListProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [confirmTarget, setConfirmTarget] = useState<HistoryCardItem | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!confirmTarget) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isDeleting) {
        setConfirmTarget(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmTarget, isDeleting]);

  async function handleConfirmDelete() {
    if (!confirmTarget) return;

    setIsDeleting(true);
    try {
      const response = await fetch(`/api/records/${confirmTarget.id}`, {
        method: "DELETE",
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        showToast(data.error ?? "Unable to delete semester record.", "error");
        return;
      }

      showToast(
        `${confirmTarget.title} deleted. Later semesters recalculated.`,
        "info",
      );
      setConfirmTarget(null);
      router.refresh();
    } catch {
      showToast("Network error while deleting record.", "error");
    } finally {
      setIsDeleting(false);
    }
  }

  if (records.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
        <p className="text-base font-semibold text-slate-800">
          No records yet. Calculate your first GPA or CGPA.
        </p>
        <p className="mt-1.5 text-sm text-slate-500">
          Once you calculate a semester, it will appear here in chronological order.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/select?mode=gpa"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            Calculate GPA
          </Link>
          <Link
            href="/select?mode=cgpa"
            className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            Calculate CGPA
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-4">
        {records.map((record) => {
          return (
            <article
              key={record.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-slate-300 sm:p-6"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {record.title}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                    {record.courseCount} course
                    {record.courseCount === 1 ? "" : "s"} &middot;{" "}
                    {record.totalCreditUnits} credit units &middot;{" "}
                    {record.totalQualityPoints} quality points
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Last updated: {record.updatedAtDisplay}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-2 text-center">
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
                      GPA
                    </span>
                    <span className="text-lg font-bold text-indigo-950">
                      {record.gpaDisplay}
                    </span>
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-center">
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                      CGPA
                    </span>
                    <span className="text-lg font-bold text-emerald-950">
                      {record.cgpaDisplay}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
                <Link
                  href={`/results/${record.id}?mode=cgpa`}
                  className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 sm:text-sm"
                >
                  View
                </Link>

                <DownloadPdfButton
                  recordId={record.id}
                  fallbackFilename={`year${record.yearLevel}-sem${record.semester}-report.pdf`}
                  variant="secondary"
                />

                <Link
                  href={`/calculate?mode=cgpa&year=${record.yearLevel}&semester=${record.semester}`}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:text-sm"
                >
                  Update
                </Link>

                <button
                  type="button"
                  onClick={() => setConfirmTarget(record)}
                  className="ml-auto cursor-pointer rounded-xl border border-rose-200 bg-rose-50/60 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 sm:text-sm"
                >
                  Delete
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {confirmTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3
              id="delete-dialog-title"
              className="text-lg font-bold text-slate-900"
            >
              Delete {confirmTarget.title}?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              This will permanently remove {confirmTarget.title} and its courses.
              The CGPA of all later semesters will be recalculated automatically.
            </p>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                disabled={isDeleting}
                className="cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="cursor-pointer rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isDeleting ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
