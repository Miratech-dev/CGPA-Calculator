import { GRADE_POINTS, type Grade } from "./config";

export interface CourseInput {
  codeOrTitle?: string;
  creditUnit: number;
  grade: string;
}

export interface CalculatedCourse {
  codeOrTitle: string;
  creditUnit: number;
  grade: Grade;
  gradePoint: number;
  qualityPoint: number;
}

export interface AcademicTotals {
  totalQualityPoints: number;
  totalCreditUnits: number;
}

export interface SemesterCalculationResult extends AcademicTotals {
  courses: CalculatedCourse[];
  gpa: number;
}

export interface CumulativeCalculationResult extends SemesterCalculationResult {
  cumulativeQualityPoints: number;
  cumulativeCreditUnits: number;
  cgpa: number;
}

function assertNonNegativeFinite(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be a non-negative finite number.`);
  }
}

/**
 * Validates and normalizes a letter grade against the backend grade mapping.
 */
export function normalizeGrade(grade: string): Grade {
  const normalized = grade.trim().toUpperCase();
  if (!Object.prototype.hasOwnProperty.call(GRADE_POINTS, normalized)) {
    throw new Error(`Invalid grade "${grade}". Expected one of: ${Object.keys(GRADE_POINTS).join(", ")}.`);
  }
  return normalized as Grade;
}

/**
 * Looks up the backend grade point for a letter grade.
 */
export function getGradePoint(grade: string): number {
  return GRADE_POINTS[normalizeGrade(grade)];
}

/**
 * Quality Points (per course) = Credit Unit * Grade Point.
 */
export function calculateCourseQualityPoints(
  creditUnit: number,
  grade: string,
): { grade: Grade; gradePoint: number; qualityPoint: number } {
  assertNonNegativeFinite(creditUnit, "Credit unit");
  const normalizedGrade = normalizeGrade(grade);
  const gradePoint = GRADE_POINTS[normalizedGrade];

  return {
    grade: normalizedGrade,
    gradePoint,
    qualityPoint: creditUnit * gradePoint,
  };
}

/**
 * GPA = Total Quality Points for the semester / Total Credit Units for the semester.
 * Guards against division by zero and truncates to 2 decimal places without rounding.
 */
export function calculateGPA(totalQualityPoints: number, totalCreditUnits: number): number {
  assertNonNegativeFinite(totalQualityPoints, "Total quality points");
  assertNonNegativeFinite(totalCreditUnits, "Total credit units");

  if (totalCreditUnits === 0) {
    return 0;
  }

  return truncateToTwoDecimals(totalQualityPoints / totalCreditUnits);
}

/**
 * Calculates per-course quality points, semester totals, and full-precision GPA.
 */
export function calculateSemesterGPA(courses: readonly CourseInput[]): SemesterCalculationResult {
  let totalQualityPoints = 0;
  let totalCreditUnits = 0;

  const calculatedCourses: CalculatedCourse[] = courses.map((course) => {
    const { grade, gradePoint, qualityPoint } = calculateCourseQualityPoints(
      course.creditUnit,
      course.grade,
    );

    totalQualityPoints += qualityPoint;
    totalCreditUnits += course.creditUnit;

    return {
      codeOrTitle: course.codeOrTitle ?? "",
      creditUnit: course.creditUnit,
      grade,
      gradePoint,
      qualityPoint,
    };
  });

  return {
    courses: calculatedCourses,
    totalQualityPoints,
    totalCreditUnits,
    gpa: calculateGPA(totalQualityPoints, totalCreditUnits),
  };
}

function sumAcademicTotals(
  totals: AcademicTotals | readonly AcademicTotals[],
): AcademicTotals {
  const list: readonly AcademicTotals[] = Array.isArray(totals)
    ? totals
    : [totals as AcademicTotals];

  let totalQualityPoints = 0;
  let totalCreditUnits = 0;

  for (const record of list) {
    assertNonNegativeFinite(record.totalQualityPoints, "Previous total quality points");
    assertNonNegativeFinite(record.totalCreditUnits, "Previous total credit units");
    totalQualityPoints += record.totalQualityPoints;
    totalCreditUnits += record.totalCreditUnits;
  }

  return { totalQualityPoints, totalCreditUnits };
}

/**
 * CGPA = (previous total quality points + current total quality points)
 *      / (previous total credit units + current total credit units).
 * Guards against division by zero and truncates to 2 decimal places without rounding.
 */
export function calculateCGPA(
  current: AcademicTotals,
  previous: AcademicTotals | readonly AcademicTotals[] = [],
): number {
  assertNonNegativeFinite(current.totalQualityPoints, "Current total quality points");
  assertNonNegativeFinite(current.totalCreditUnits, "Current total credit units");

  const prev = sumAcademicTotals(previous);
  const combinedQualityPoints = prev.totalQualityPoints + current.totalQualityPoints;
  const combinedCreditUnits = prev.totalCreditUnits + current.totalCreditUnits;

  if (combinedCreditUnits === 0) {
    return 0;
  }

  return truncateToTwoDecimals(combinedQualityPoints / combinedCreditUnits);
}

/**
 * Computes both current semester GPA and cumulative CGPA truncated to 2 decimal places.
 */
export function calculateSemesterAndCGPA(
  courses: readonly CourseInput[],
  previous: AcademicTotals | readonly AcademicTotals[] = [],
): CumulativeCalculationResult {
  const semesterResult = calculateSemesterGPA(courses);
  const prev = sumAcademicTotals(previous);

  return {
    ...semesterResult,
    cumulativeQualityPoints: prev.totalQualityPoints + semesterResult.totalQualityPoints,
    cumulativeCreditUnits: prev.totalCreditUnits + semesterResult.totalCreditUnits,
    cgpa: calculateCGPA(semesterResult, prev),
  };
}

/**
 * Truncates a GPA/CGPA to 2 decimal places without rounding/approximation.
 */
export function truncateToTwoDecimals(value: number): number {
  if (!Number.isFinite(value) || value === 0) {
    return 0;
  }
  return Math.trunc(value * 100 + Math.sign(value) * 1e-12) / 100;
}

export const roundForDisplay = truncateToTwoDecimals;

/**
 * Formats a GPA/CGPA to 2 decimal places without rounding/approximation.
 */
export function formatGPA(value: number): string {
  return truncateToTwoDecimals(value).toFixed(2);
}
