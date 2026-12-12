import { describe, expect, it } from "vitest";
import {
  COURSE_GRADES,
  isCourseRowEmpty,
  validateCourseRows,
} from "./course-validation";

describe("course-validation", () => {
  it("exposes only letter grades A-F without numeric points", () => {
    expect(COURSE_GRADES).toEqual(["A", "B", "C", "D", "E", "F"]);
  });

  it("ignores fully empty rows and accepts valid rows", () => {
    expect(isCourseRowEmpty({ codeOrTitle: "  ", creditUnit: "", grade: "" })).toBe(
      true,
    );

    const result = validateCourseRows([
      { codeOrTitle: "CSC 101", creditUnit: "3", grade: "A" },
      { codeOrTitle: "", creditUnit: "", grade: "" },
      { codeOrTitle: "MTH 101", creditUnit: 2, grade: "b" },
      { codeOrTitle: "   ", creditUnit: "", grade: "" },
      { codeOrTitle: "PHY 101", creditUnit: "4", grade: "C" },
    ]);

    expect(result.valid).toBe(true);
    expect(result.courses).toEqual([
      { codeOrTitle: "CSC 101", creditUnit: 3, grade: "A" },
      { codeOrTitle: "MTH 101", creditUnit: 2, grade: "B" },
      { codeOrTitle: "PHY 101", creditUnit: 4, grade: "C" },
    ]);
  });

  it("flags half-filled rows and invalid credit units or grades", () => {
    const result = validateCourseRows([
      { codeOrTitle: "CSC 101", creditUnit: "", grade: "A" },
      { codeOrTitle: "", creditUnit: "3", grade: "B" },
      { codeOrTitle: "MTH 102", creditUnit: "11", grade: "C" },
      { codeOrTitle: "PHY 102", creditUnit: "2.5", grade: "G" },
    ]);

    expect(result.valid).toBe(false);
    expect(result.rowErrors[0]?.creditUnit).toBeDefined();
    expect(result.rowErrors[1]?.codeOrTitle).toBeDefined();
    expect(result.rowErrors[2]?.creditUnit).toBeDefined();
    expect(result.rowErrors[3]?.creditUnit).toBeDefined();
    expect(result.rowErrors[3]?.grade).toBeDefined();
  });

  it("rejects submissions where all rows are empty", () => {
    const result = validateCourseRows([
      { codeOrTitle: "", creditUnit: "", grade: "" },
      { codeOrTitle: "", creditUnit: "", grade: "" },
    ]);

    expect(result.valid).toBe(false);
    expect(result.formError).toContain("at least one complete course");
  });
});

