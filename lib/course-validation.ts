export const COURSE_GRADES = ["A", "B", "C", "D", "E", "F"] as const;
export type CourseGradeLetter = (typeof COURSE_GRADES)[number];

export const MIN_CREDIT_UNIT = 1;
export const MAX_CREDIT_UNIT = 10;
export const MAX_COURSES_PER_SEMESTER = 50;

export interface RawCourseRow {
  codeOrTitle: string;
  creditUnit: string | number;
  grade: string;
}

export interface ValidatedCourseRow {
  codeOrTitle: string;
  creditUnit: number;
  grade: CourseGradeLetter;
}

export interface CourseRowError {
  codeOrTitle?: string;
  creditUnit?: string;
  grade?: string;
}

export interface CourseRowsValidationResult {
  valid: boolean;
  courses: ValidatedCourseRow[];
  rowErrors: Record<number, CourseRowError>;
  formError: string | null;
}

export function isCourseRowEmpty(row: RawCourseRow): boolean {
  const code = String(row.codeOrTitle ?? "").trim();
  const cu = String(row.creditUnit ?? "").trim();
  const grade = String(row.grade ?? "").trim();
  return code === "" && cu === "" && grade === "";
}

export function parseCreditUnit(value: string | number): number | null {
  const raw = String(value ?? "").trim();
  if (!/^\d+$/.test(raw)) {
    return null;
  }
  const parsed = Number(raw);
  if (
    !Number.isInteger(parsed) ||
    parsed < MIN_CREDIT_UNIT ||
    parsed > MAX_CREDIT_UNIT
  ) {
    return null;
  }
  return parsed;
}

export function normalizeCourseGrade(value: string): CourseGradeLetter | null {
  const upper = String(value ?? "").trim().toUpperCase();
  return COURSE_GRADES.includes(upper as CourseGradeLetter)
    ? (upper as CourseGradeLetter)
    : null;
}

/**
 * Ignores fully empty rows, flags half-filled or invalid rows, and requires at least one valid course.
 * Contains no grade point values (those live exclusively in backend lib/config.ts).
 */
export function validateCourseRows(
  rows: readonly RawCourseRow[],
): CourseRowsValidationResult {
  if (!Array.isArray(rows)) {
    return {
      valid: false,
      courses: [],
      rowErrors: {},
      formError: "Invalid course list submitted.",
    };
  }

  if (rows.length > MAX_COURSES_PER_SEMESTER) {
    return {
      valid: false,
      courses: [],
      rowErrors: {},
      formError: `You can submit at most ${MAX_COURSES_PER_SEMESTER} courses per semester.`,
    };
  }

  const rowErrors: Record<number, CourseRowError> = {};
  const courses: ValidatedCourseRow[] = [];

  rows.forEach((row, index) => {
    if (isCourseRowEmpty(row)) {
      return;
    }

    const errors: CourseRowError = {};
    const codeOrTitle = String(row.codeOrTitle ?? "").trim();
    const creditUnit = parseCreditUnit(row.creditUnit);
    const grade = normalizeCourseGrade(row.grade);

    if (!codeOrTitle) {
      errors.codeOrTitle = "Course Code/Title is required.";
    } else if (codeOrTitle.length > 120) {
      errors.codeOrTitle = "Course Code/Title must be 120 characters or fewer.";
    }

    if (creditUnit === null) {
      errors.creditUnit = `Enter an integer from ${MIN_CREDIT_UNIT} to ${MAX_CREDIT_UNIT}.`;
    }

    if (grade === null) {
      errors.grade = "Select a grade (A–F).";
    }

    if (Object.keys(errors).length > 0) {
      rowErrors[index] = errors;
      return;
    }

    courses.push({
      codeOrTitle,
      creditUnit: creditUnit as number,
      grade: grade as CourseGradeLetter,
    });
  });

  if (Object.keys(rowErrors).length > 0) {
    return {
      valid: false,
      courses: [],
      rowErrors,
      formError: "Please complete or remove highlighted half-filled rows.",
    };
  }

  if (courses.length === 0) {
    return {
      valid: false,
      courses: [],
      rowErrors: {},
      formError: "Please enter at least one complete course before calculating.",
    };
  }

  return {
    valid: true,
    courses,
    rowErrors: {},
    formError: null,
  };
}

