"use client";

import { useState } from "react";
import { useToast } from "./ToastProvider";

interface DownloadPdfButtonProps {
  recordId: string;
  fallbackFilename?: string;
  variant?: "primary" | "secondary";
}

export function DownloadPdfButton({
  recordId,
  fallbackFilename = "cgpa-report.pdf",
  variant = "primary",
}: DownloadPdfButtonProps) {
  const { showToast } = useToast();
  const [isDownloading, setIsDownloading] = useState(false);

  async function handleDownload() {
    setIsDownloading(true);
    try {
      const response = await fetch(`/api/records/${recordId}/pdf`, {
        method: "GET",
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        showToast(
          data.error ?? "Unable to generate PDF report.",
          "error",
        );
        return;
      }

      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") ?? "";
      const match = disposition.match(/filename="([^"]+)"/);
      const filename = match?.[1] ?? fallbackFilename;

      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);

      showToast("PDF report downloaded.", "success");
    } catch {
      showToast("Network error while downloading PDF.", "error");
    } finally {
      setIsDownloading(false);
    }
  }

  const styleClass =
    variant === "secondary"
      ? "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
      : "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={isDownloading}
      className={styleClass}
    >
      <span aria-hidden="true">&#8595;</span>
      <span>{isDownloading ? "Preparing PDF..." : "Download PDF"}</span>
    </button>
  );
}
