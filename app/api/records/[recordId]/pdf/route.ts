import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { generateSemesterPdf } from "@/lib/pdf-report";
import { getAuthorizedSemesterReportData } from "@/lib/report-data";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ recordId: string }> },
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }

  const { recordId } = await context.params;
  if (!recordId) {
    return NextResponse.json(
      { error: "Record ID is required." },
      { status: 400 },
    );
  }

  const reportData = await getAuthorizedSemesterReportData(recordId, user);
  if (!reportData) {
    return NextResponse.json({ error: "Record not found." }, { status: 404 });
  }

  const pdfBytes = await generateSemesterPdf(reportData.reportInput);
  const filename = `${reportData.filenameBase}.pdf`;

  return new NextResponse(new Uint8Array(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
