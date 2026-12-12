import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { generateSemesterPdf } from "./pdf-report";

describe("pdf-report", () => {
  it("generates a valid single-page PDF report with standard course data", async () => {
    const bytes = await generateSemesterPdf({
      student: {
        fullName: "Ada Lovelace",
        department: "Computer Science",
        faculty: "Science",
      },
      record: {
        yearLevel: 1,
        semester: 2,
        totalCreditUnits: 6,
        totalQualityPoints: 27,
        gpa: 4.5,
        cgpa: 62 / 15,
        updatedAt: new Date("2026-12-11T10:00:00Z"),
        courses: [
          {
            codeOrTitle: "CSC 102",
            creditUnit: 3,
            grade: "B",
            gradePoint: 4,
            qualityPoint: 12,
          },
          {
            codeOrTitle: "MTH 102",
            creditUnit: 3,
            grade: "A",
            gradePoint: 5,
            qualityPoint: 15,
          },
        ],
      },
      previousTotals: {
        count: 1,
        totalCreditUnits: 9,
        totalQualityPoints: 35,
      },
      generatedAt: new Date("2026-12-11T10:00:00Z"),
    });

    const header = Buffer.from(bytes.slice(0, 5)).toString("ascii");
    expect(header).toBe("%PDF-");

    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBe(1);
  });

  it("paginates cleanly for many courses and sanitizes non-WinAnsi characters", async () => {
    const manyCourses = Array.from({ length: 30 }, (_, idx) => ({
      codeOrTitle: `Course ${idx + 1} ★ Title`,
      creditUnit: 2,
      grade: "A",
      gradePoint: 5,
      qualityPoint: 10,
    }));

    const bytes = await generateSemesterPdf({
      student: {
        fullName: "Student ★ Name",
        department: "Engineering",
        faculty: "Technology",
      },
      record: {
        yearLevel: 2,
        semester: 1,
        totalCreditUnits: 60,
        totalQualityPoints: 300,
        gpa: 5,
        cgpa: 5,
        updatedAt: new Date("2026-12-11T10:00:00Z"),
        courses: manyCourses,
      },
      previousTotals: {
        count: 0,
        totalCreditUnits: 0,
        totalQualityPoints: 0,
      },
    });

    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBeGreaterThan(1);
  });

  it("embeds a PNG profile picture in square shape and falls back safely on invalid photo bytes", async () => {
    // Valid 1x1 blue PNG
    const validPngBase64 =
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkWPjfDwAEfQHzbpFsPDAAAAAElFTkSuQmCC";
    const validPngBytes = Buffer.from(validPngBase64, "base64");

    const bytesWithPhoto = await generateSemesterPdf({
      student: {
        fullName: "Ada Lovelace",
        department: "Computer Science",
        faculty: "Science",
        photo: {
          buffer: validPngBytes,
          contentType: "image/png",
        },
      },
      record: {
        yearLevel: 1,
        semester: 2,
        totalCreditUnits: 6,
        totalQualityPoints: 27,
        gpa: 4.5,
        cgpa: 4.13,
        updatedAt: new Date("2026-12-12T10:00:00Z"),
        courses: [
          {
            codeOrTitle: "CSC 102",
            creditUnit: 3,
            grade: "B",
            gradePoint: 4,
            qualityPoint: 12,
          },
          {
            codeOrTitle: "MTH 102",
            creditUnit: 3,
            grade: "A",
            gradePoint: 5,
            qualityPoint: 15,
          },
        ],
      },
      previousTotals: {
        count: 1,
        totalCreditUnits: 9,
        totalQualityPoints: 35,
      },
    });

    const parsedWithPhoto = await PDFDocument.load(bytesWithPhoto);
    expect(parsedWithPhoto.getPageCount()).toBe(1);

    // Corrupt image buffer falls back cleanly to initials box
    const bytesWithCorruptPhoto = await generateSemesterPdf({
      student: {
        fullName: "Ada Lovelace",
        department: "Computer Science",
        faculty: "Science",
        photo: {
          buffer: Buffer.from("not-a-real-png"),
          contentType: "image/png",
        },
      },
      record: {
        yearLevel: 1,
        semester: 1,
        totalCreditUnits: 3,
        totalQualityPoints: 15,
        gpa: 5,
        cgpa: 5,
        updatedAt: new Date("2026-12-12T10:00:00Z"),
        courses: [
          {
            codeOrTitle: "CSC 101",
            creditUnit: 3,
            grade: "A",
            gradePoint: 5,
            qualityPoint: 15,
          },
        ],
      },
      previousTotals: {
        count: 0,
        totalCreditUnits: 0,
        totalQualityPoints: 0,
      },
    });

    const parsedFallback = await PDFDocument.load(bytesWithCorruptPhoto);
    expect(parsedFallback.getPageCount()).toBe(1);
  });
});
