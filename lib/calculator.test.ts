import { describe, expect, it } from "vitest";
import { GRADE_POINTS } from "./config";
import {
  calculateCGPA,
  calculateCourseQualityPoints,
  calculateGPA,
  calculateSemesterAndCGPA,
  calculateSemesterGPA,
  formatGPA,
  truncateToTwoDecimals,
} from "./calculator";

describe("GRADE_POINTS config", () => {
  it("maps A-F to 5-0", () => {
    expect(GRADE_POINTS).toEqual({
      A: 5,
      B: 4,
      C: 3,
      D: 2,
      E: 1,
      F: 0,
    });
  });
});

describe("calculator", () => {
  it("handles all F grades", () => {
    const result = calculateSemesterAndCGPA([
      { codeOrTitle: "MTH101", creditUnit: 3, grade: "F" },
      { codeOrTitle: "PHY101", creditUnit: 2, grade: "F" },
      { codeOrTitle: "CHM101", creditUnit: 4, grade: "F" },
    ]);

    expect(result.totalCreditUnits).toBe(9);
    expect(result.totalQualityPoints).toBe(0);
    expect(result.gpa).toBe(0);
    expect(result.cgpa).toBe(0);
    expect(formatGPA(result.gpa)).toBe("0.00");
    expect(formatGPA(result.cgpa)).toBe("0.00");
  });

  it("handles a single course", () => {
    const course = calculateCourseQualityPoints(3, "B");
    expect(course).toEqual({ grade: "B", gradePoint: 4, qualityPoint: 12 });

    const result = calculateSemesterAndCGPA([
      { codeOrTitle: "CSC201", creditUnit: 3, grade: "B" },
    ]);

    expect(result.totalCreditUnits).toBe(3);
    expect(result.totalQualityPoints).toBe(12);
    expect(result.gpa).toBe(4);
    expect(result.cgpa).toBe(4);
    expect(formatGPA(result.gpa)).toBe("4.00");
    expect(formatGPA(result.cgpa)).toBe("4.00");
  });

  it("handles mixed credit units and grades", () => {
    const result = calculateSemesterGPA([
      { codeOrTitle: "CSC101", creditUnit: 1, grade: "A" }, // 1 * 5 = 5
      { codeOrTitle: "MTH102", creditUnit: 2, grade: "D" }, // 2 * 2 = 4
      { codeOrTitle: "GST101", creditUnit: 3, grade: "E" }, // 3 * 1 = 3
      { codeOrTitle: "ENG101", creditUnit: 4, grade: "B" }, // 4 * 4 = 16
      { codeOrTitle: "BIO101", creditUnit: 5, grade: "C" }, // 5 * 3 = 15
    ]);

    expect(result.totalCreditUnits).toBe(15);
    expect(result.totalQualityPoints).toBe(43);
    expect(result.gpa).toBe(2.86);
    expect(truncateToTwoDecimals(result.gpa)).toBe(2.86);
    expect(formatGPA(result.gpa)).toBe("2.86");
  });

  it("handles no previous records across omitted, empty array, and zero totals", () => {
    const courses = [
      { codeOrTitle: "CSC301", creditUnit: 3, grade: "A" },
      { codeOrTitle: "CSC302", creditUnit: 3, grade: "C" },
    ];

    const withOmitted = calculateSemesterAndCGPA(courses);
    const withEmptyArray = calculateSemesterAndCGPA(courses, []);
    const withZeroTotals = calculateSemesterAndCGPA(courses, {
      totalQualityPoints: 0,
      totalCreditUnits: 0,
    });

    expect(withOmitted.totalQualityPoints).toBe(24);
    expect(withOmitted.totalCreditUnits).toBe(6);
    expect(withOmitted.gpa).toBe(4);
    expect(withOmitted.cgpa).toBe(4);
    expect(withEmptyArray.cgpa).toBe(4);
    expect(withZeroTotals.cgpa).toBe(4);
  });

  it("matches the exact multi-semester verification check", () => {
    // Semester 1: 3CU(A), 2CU(B), 4CU(C) -> QP=35, CU=9, 35/9 = 3.8888... -> 3.88 (truncated)
    const sem1 = calculateSemesterAndCGPA([
      { codeOrTitle: "Course 1", creditUnit: 3, grade: "A" },
      { codeOrTitle: "Course 2", creditUnit: 2, grade: "B" },
      { codeOrTitle: "Course 3", creditUnit: 4, grade: "C" },
    ]);

    expect(sem1.totalQualityPoints).toBe(35);
    expect(sem1.totalCreditUnits).toBe(9);
    expect(sem1.gpa).toBe(3.88);
    expect(truncateToTwoDecimals(sem1.gpa)).toBe(3.88);
    expect(formatGPA(sem1.gpa)).toBe("3.88");
    expect(formatGPA(sem1.cgpa)).toBe("3.88");

    // Semester 2: 3CU(B), 3CU(A) -> QP=27, CU=6, GPA=4.50
    const sem2 = calculateSemesterAndCGPA(
      [
        { codeOrTitle: "Course 4", creditUnit: 3, grade: "B" },
        { codeOrTitle: "Course 5", creditUnit: 3, grade: "A" },
      ],
      [{ totalQualityPoints: sem1.totalQualityPoints, totalCreditUnits: sem1.totalCreditUnits }],
    );

    expect(sem2.totalQualityPoints).toBe(27);
    expect(sem2.totalCreditUnits).toBe(6);
    expect(sem2.gpa).toBe(4.5);
    expect(formatGPA(sem2.gpa)).toBe("4.50");

    // CGPA = (35 + 27) / (9 + 6) = 62 / 15 = 4.133333... -> 4.13
    expect(sem2.cumulativeQualityPoints).toBe(62);
    expect(sem2.cumulativeCreditUnits).toBe(15);
    expect(sem2.cgpa).toBe(4.13);
    expect(truncateToTwoDecimals(sem2.cgpa)).toBe(4.13);
    expect(formatGPA(sem2.cgpa)).toBe("4.13");
  });

  it("truncates to 2 decimal places without rounding (e.g. 4.666666666 -> 4.66)", () => {
    expect(calculateGPA(70, 15)).toBe(4.66);
    expect(formatGPA(4.666666666)).toBe("4.66");
    expect(truncateToTwoDecimals(4.666666666)).toBe(4.66);
    expect(truncateToTwoDecimals(4.999999999)).toBe(4.99);
    expect(truncateToTwoDecimals(1.13)).toBe(1.13);
    expect(formatGPA(1.13)).toBe("1.13");
  });

  it("guards against division by zero", () => {
    expect(calculateGPA(0, 0)).toBe(0);
    expect(calculateCGPA({ totalQualityPoints: 0, totalCreditUnits: 0 }, [])).toBe(0);

    const emptySemester = calculateSemesterAndCGPA([]);
    expect(emptySemester.totalQualityPoints).toBe(0);
    expect(emptySemester.totalCreditUnits).toBe(0);
    expect(emptySemester.gpa).toBe(0);
    expect(emptySemester.cgpa).toBe(0);
    expect(formatGPA(emptySemester.gpa)).toBe("0.00");

    const zeroCuSemester = calculateSemesterAndCGPA([
      { codeOrTitle: "SEM000", creditUnit: 0, grade: "A" },
    ]);
    expect(zeroCuSemester.gpa).toBe(0);
    expect(zeroCuSemester.cgpa).toBe(0);
  });

  it("rejects invalid grades and negative credit units", () => {
    expect(() => calculateCourseQualityPoints(3, "G")).toThrow();
    expect(() => calculateCourseQualityPoints(3, "toString")).toThrow();
    expect(() => calculateCourseQualityPoints(-1, "A")).toThrow();
  });
});

