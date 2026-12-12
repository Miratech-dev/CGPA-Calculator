import Link from "next/link";
import type { SessionUser } from "@/lib/auth";
import { LogoutButton } from "./LogoutButton";

interface AppHeaderProps {
  user: SessionUser;
  activePath: "/dashboard" | "/select" | "/calculate" | "/history";
}

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AppHeader({ user, activePath }: AppHeaderProps) {
  const isHistory = activePath === "/history";
  const isDashboardOrFlow = !isHistory;

  return (
    <header className="border-b border-slate-200 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/dashboard" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white shadow-xs shadow-indigo-600/25">
              CG
            </div>
            <div>
              <span className="block text-sm font-bold text-slate-900 sm:text-base">
                CGPA Calculator
              </span>
              <span className="block text-[11px] text-slate-500">
                Student Portal
              </span>
            </div>
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-2">
            <Link
              href="/dashboard"
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                isDashboardOrFlow
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              Dashboard
            </Link>
            <Link
              href="/history"
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                isHistory
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              CGPA History
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2.5 sm:flex">
            {user.photoPath ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.photoPath}
                alt={`${user.fullName}'s avatar`}
                className="h-8 w-8 rounded-full border border-slate-200 object-cover"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                {getInitials(user.fullName)}
              </div>
            )}
            <span className="max-w-36 truncate text-sm font-medium text-slate-700">
              {user.fullName}
            </span>
          </div>

          <LogoutButton />
        </div>
      </div>
    </header>
  );
}

