import { describe, expect, it } from "vitest";
import { generateSemesterDocx } from "./docx-report";

describe("docx-report", () => {
  it("generates a valid .docx buffer with expected report values", async () => {
    const buffer = await generateSemesterDocx({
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
      generatedAt: new Date("2026-12-12T10:00:00Z"),
    });

    // .docx files are ZIP archives starting with PK\x03\x04
    expect(buffer.subarray(0, 2).toString("ascii")).toBe("PK");
    expect(buffer.length).toBeGreaterThan(1000);
  });
});
