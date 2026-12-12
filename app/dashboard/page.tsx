import Link from "next/link";
import { AppHeader, getInitials } from "@/components/AppHeader";
import { requireSessionUser } from "@/lib/auth";

export default async function DashboardPage() {
  const user = await requireSessionUser();

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#eef2ff_0%,_#f8fafc_45%,_#f8fafc_100%)]">
      <AppHeader user={user} activePath="/dashboard" />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
            {user.photoPath ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.photoPath}
                alt={`${user.fullName}'s profile photo`}
                className="h-20 w-20 shrink-0 rounded-2xl border border-slate-200 object-cover shadow-xs"
              />
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-2xl font-bold text-indigo-700">
                {getInitials(user.fullName)}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Welcome back
              </p>
              <h1 className="mt-1 truncate text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Hello, {user.fullName}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                  Department: {user.department}
                </span>
                <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                  Faculty: {user.faculty}
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-8">
          <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                What would you like to calculate?
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Choose single-semester GPA or cumulative CGPA across semesters.
              </p>
            </div>
            <Link
              href="/history"
              className="text-sm font-semibold text-indigo-600 transition hover:text-indigo-700 hover:underline"
            >
              View CGPA History &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Link
              href="/select?mode=gpa"
              className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-sm font-bold text-indigo-700 transition group-hover:bg-indigo-600 group-hover:text-white">
                    GPA
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                    Single Semester
                  </span>
                </div>

                <h3 className="mt-5 text-lg font-bold text-slate-900 group-hover:text-indigo-700">
                  Calculate GPA
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Compute your Grade Point Average for one specific semester
                  (Year 1–8, 1st or 2nd Semester).
                </p>
              </div>

              <div className="mt-6 flex items-center gap-1.5 text-sm font-semibold text-indigo-600">
                <span>Select year &amp; semester</span>
                <span
                  aria-hidden="true"
                  className="transition-transform group-hover:translate-x-1"
                >
                  &rarr;
                </span>
              </div>
            </Link>

            <Link
              href="/select?mode=cgpa"
              className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-sm font-bold text-emerald-700 transition group-hover:bg-emerald-600 group-hover:text-white">
                    CGPA
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                    Cumulative
                  </span>
                </div>

                <h3 className="mt-5 text-lg font-bold text-slate-900 group-hover:text-indigo-700">
                  Calculate CGPA
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Calculate your Cumulative Grade Point Average by combining your
                  stored previous semester totals with a new or updated semester.
                </p>
              </div>

              <div className="mt-6 flex items-center gap-1.5 text-sm font-semibold text-indigo-600">
                <span>Select year &amp; semester</span>
                <span
                  aria-hidden="true"
                  className="transition-transform group-hover:translate-x-1"
                >
                  &rarr;
                </span>
              </div>
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
