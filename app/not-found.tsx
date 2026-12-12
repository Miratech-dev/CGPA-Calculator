import Link from "next/link";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,_#eef2ff_0%,_#f8fafc_55%,_#f1f5f9_100%)] px-4 py-12">
      <section className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-8 text-center shadow-lg shadow-slate-200/50">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-base font-bold text-indigo-700">
          404
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
          Page or record not found
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          The page or academic record you requested does not exist or belongs to
          another account.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/dashboard"
            className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            Go to Dashboard
          </Link>
          <Link
            href="/history"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            CGPA History
          </Link>
        </div>
      </section>
    </main>
  );
}
