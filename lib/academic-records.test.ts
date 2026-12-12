import { describe, expect, it } from "vitest";
import {
  formatSemesterLabel,
  isEarlierSemester,
  parseCalculationMode,
  parseSemesterNumber,
  parseYearLevel,
  SEMESTERS,
  summarizePreviousSemesters,
  YEAR_LEVELS,
} from "./academic-records";

describe("academic-records helpers", () => {
  it("defines Years 1-8 and exactly 2 semesters per year", () => {
    expect(YEAR_LEVELS).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(SEMESTERS).toEqual([1, 2]);
    expect(formatSemesterLabel(1)).toBe("1st Semester");
    expect(formatSemesterLabel(2)).toBe("2nd Semester");
  });

  it("parses valid mode, year levels, and semesters and rejects invalid ones", () => {
    expect(parseCalculationMode("gpa")).toBe("gpa");
    expect(parseCalculationMode("cgpa")).toBe("cgpa");
    expect(parseCalculationMode("other")).toBeNull();

    expect(parseYearLevel("1")).toBe(1);
    expect(parseYearLevel("8")).toBe(8);
    expect(parseYearLevel("0")).toBeNull();
    expect(parseYearLevel("9")).toBeNull();
    expect(parseYearLevel("2.5")).toBeNull();

    expect(parseSemesterNumber("1")).toBe(1);
    expect(parseSemesterNumber("2")).toBe(2);
    expect(parseSemesterNumber("3")).toBeNull();
  });

  it("identifies strictly earlier semesters correctly", () => {
    expect(
      isEarlierSemester({ yearLevel: 1, semester: 1 }, { yearLevel: 1, semester: 2 }),
    ).toBe(true);
    expect(
      isEarlierSemester({ yearLevel: 1, semester: 2 }, { yearLevel: 2, semester: 1 }),
    ).toBe(true);
    expect(
      isEarlierSemester({ yearLevel: 2, semester: 1 }, { yearLevel: 2, semester: 1 }),
    ).toBe(false);
    expect(
      isEarlierSemester({ yearLevel: 2, semester: 2 }, { yearLevel: 2, semester: 1 }),
    ).toBe(false);
  });

  it("summarizes previous semesters for CGPA mode", () => {
    const records = [
      { yearLevel: 1, semester: 1, totalQualityPoints: 35, totalCreditUnits: 9 },
      { yearLevel: 1, semester: 2, totalQualityPoints: 27, totalCreditUnits: 6 },
      { yearLevel: 2, semester: 1, totalQualityPoints: 40, totalCreditUnits: 10 },
    ];

    const beforeY1S1 = summarizePreviousSemesters(records, 1, 1);
    expect(beforeY1S1.count).toBe(0);
    expect(beforeY1S1.totalQualityPoints).toBe(0);
    expect(beforeY1S1.totalCreditUnits).toBe(0);

    const beforeY2S1 = summarizePreviousSemesters(records, 2, 1);
    expect(beforeY2S1.count).toBe(2);
    expect(beforeY2S1.totalQualityPoints).toBe(62);
    expect(beforeY2S1.totalCreditUnits).toBe(15);
  });
});

