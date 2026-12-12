import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { formatSemesterLabel, type SemesterNumber } from "./academic-records";
import { formatGPA } from "./calculator";
import type { SemesterReportInput } from "./report-data";

function formatDocxDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

function makeCell(
  text: string,
  options: {
    bold?: boolean;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    fill?: string;
    color?: string;
    size?: number;
    widthPct?: number;
  } = {},
): TableCell {
  const {
    bold = false,
    align = AlignmentType.LEFT,
    fill,
    color = "0F172A",
    size = 20,
    widthPct,
  } = options;

  return new TableCell({
    width: widthPct
      ? { size: widthPct, type: WidthType.PERCENTAGE }
      : undefined,
    shading: fill ? { type: ShadingType.CLEAR, fill } : undefined,
    margins: { top: 100, bottom: 100, left: 130, right: 130 },
    children: [
      new Paragraph({
        alignment: align,
        children: [
          new TextRun({
            text,
            bold,
            color,
            size,
            font: "Calibri",
          }),
        ],
      }),
    ],
  });
}

/**
 * Generates a Word (.docx) academic report using the `docx` library.
 */
export async function generateSemesterDocx(
  input: SemesterReportInput,
): Promise<Buffer> {
  const generatedAt = input.generatedAt ?? new Date();
  const generatedLabel = formatDocxDate(generatedAt);
  const updatedLabel = formatDocxDate(input.record.updatedAt);
  const semesterLabel = formatSemesterLabel(
    input.record.semester as SemesterNumber,
  );
  const termTitle = `Year ${input.record.yearLevel} - ${semesterLabel}`;

  const cumulativeCU =
    input.previousTotals.totalCreditUnits + input.record.totalCreditUnits;
  const cumulativeQP =
    input.previousTotals.totalQualityPoints + input.record.totalQualityPoints;

  const previousText =
    input.previousTotals.count > 0
      ? `${input.previousTotals.totalCreditUnits} Credit Units / ${input.previousTotals.totalQualityPoints} Quality Points (${input.previousTotals.count} earlier semester${input.previousTotals.count === 1 ? "" : "s"})`
      : "None (First Semester)";

  const courseRows = input.record.courses.map(
    (course, idx) =>
      new TableRow({
        children: [
          makeCell(course.codeOrTitle, {
            fill: idx % 2 === 1 ? "F8FAFC" : "FFFFFF",
            widthPct: 44,
          }),
          makeCell(String(course.creditUnit), {
            align: AlignmentType.RIGHT,
            fill: idx % 2 === 1 ? "F8FAFC" : "FFFFFF",
            widthPct: 14,
          }),
          makeCell(course.grade, {
            bold: true,
            align: AlignmentType.CENTER,
            fill: idx % 2 === 1 ? "F8FAFC" : "FFFFFF",
            widthPct: 12,
          }),
          makeCell(String(course.gradePoint), {
            align: AlignmentType.RIGHT,
            fill: idx % 2 === 1 ? "F8FAFC" : "FFFFFF",
            widthPct: 15,
          }),
          makeCell(String(course.qualityPoint), {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: idx % 2 === 1 ? "F8FAFC" : "FFFFFF",
            widthPct: 15,
          }),
        ],
      }),
  );

  const courseTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 6, color: "CBD5E1" },
      bottom: { style: BorderStyle.SINGLE, size: 6, color: "CBD5E1" },
      left: { style: BorderStyle.SINGLE, size: 4, color: "E2E8F0" },
      right: { style: BorderStyle.SINGLE, size: 4, color: "E2E8F0" },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: "E2E8F0" },
      insideVertical: { style: BorderStyle.NONE },
    },
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          makeCell("Course Code/Title", {
            bold: true,
            fill: "0F172A",
            color: "FFFFFF",
            widthPct: 44,
          }),
          makeCell("Credit Unit", {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: "0F172A",
            color: "FFFFFF",
            widthPct: 14,
          }),
          makeCell("Grade", {
            bold: true,
            align: AlignmentType.CENTER,
            fill: "0F172A",
            color: "FFFFFF",
            widthPct: 12,
          }),
          makeCell("Grade Point", {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: "0F172A",
            color: "FFFFFF",
            widthPct: 15,
          }),
          makeCell("Quality Point", {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: "0F172A",
            color: "FFFFFF",
            widthPct: 15,
          }),
        ],
      }),
      ...courseRows,
      new TableRow({
        children: [
          makeCell("Total", {
            bold: true,
            fill: "EEF2FF",
            color: "312E81",
            widthPct: 44,
          }),
          makeCell(String(input.record.totalCreditUnits), {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: "EEF2FF",
            color: "312E81",
            widthPct: 14,
          }),
          makeCell("-", {
            align: AlignmentType.CENTER,
            fill: "EEF2FF",
            color: "312E81",
            widthPct: 12,
          }),
          makeCell("-", {
            align: AlignmentType.RIGHT,
            fill: "EEF2FF",
            color: "312E81",
            widthPct: 15,
          }),
          makeCell(String(input.record.totalQualityPoints), {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: "EEF2FF",
            color: "312E81",
            widthPct: 15,
          }),
        ],
      }),
    ],
  });

  const summaryTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 6, color: "CBD5E1" },
      bottom: { style: BorderStyle.SINGLE, size: 6, color: "CBD5E1" },
      left: { style: BorderStyle.SINGLE, size: 6, color: "CBD5E1" },
      right: { style: BorderStyle.SINGLE, size: 6, color: "CBD5E1" },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: "E2E8F0" },
      insideVertical: { style: BorderStyle.SINGLE, size: 4, color: "E2E8F0" },
    },
    rows: [
      new TableRow({
        children: [
          makeCell(`Semester GPA (${termTitle})`, {
            bold: true,
            fill: "F8FAFC",
            widthPct: 55,
          }),
          makeCell(formatGPA(input.record.gpa), {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: "F8FAFC",
            color: "312E81",
            size: 24,
            widthPct: 45,
          }),
        ],
      }),
      new TableRow({
        children: [
          makeCell("Previous Cumulative Totals", {
            fill: "FFFFFF",
            widthPct: 55,
          }),
          makeCell(previousText, {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: "FFFFFF",
            widthPct: 45,
          }),
        ],
      }),
      new TableRow({
        children: [
          makeCell("New Cumulative Totals", {
            fill: "FFFFFF",
            widthPct: 55,
          }),
          makeCell(`${cumulativeCU} Credit Units / ${cumulativeQP} Quality Points`, {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: "FFFFFF",
            widthPct: 45,
          }),
        ],
      }),
      new TableRow({
        children: [
          makeCell("CUMULATIVE CGPA (5.00 Scale)", {
            bold: true,
            fill: "ECFDF5",
            color: "065F46",
            size: 24,
            widthPct: 55,
          }),
          makeCell(formatGPA(input.record.cgpa), {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: "ECFDF5",
            color: "065F46",
            size: 32,
            widthPct: 45,
          }),
        ],
      }),
    ],
  });

  const doc = new Document({
    sections: [
      {
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: `Generated: ${generatedLabel}  |  Last updated: ${updatedLabel}  |  CGPA Calculator`,
                    size: 18,
                    color: "64748B",
                    font: "Calibri",
                  }),
                ],
              }),
            ],
          }),
        },
        children: [
          new Paragraph({
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: "CGPA CALCULATOR - ACADEMIC SEMESTER REPORT",
                bold: true,
                size: 22,
                color: "4F46E5",
                font: "Calibri",
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: input.student.fullName,
                bold: true,
                size: 32,
                color: "0F172A",
                font: "Calibri",
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: `Department: ${input.student.department}   |   Faculty: ${input.student.faculty}`,
                size: 20,
                color: "334155",
                font: "Calibri",
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 220 },
            children: [
              new TextRun({
                text: `${termTitle}   |   Generated: ${generatedLabel}`,
                bold: true,
                size: 20,
                color: "4338CA",
                font: "Calibri",
              }),
            ],
          }),
          courseTable,
          new Paragraph({ spacing: { before: 240, after: 120 }, children: [] }),
          summaryTable,
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}
