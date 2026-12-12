export const MIN_PASSWORD_LENGTH = 6;
export const MAX_PHOTO_SIZE_BYTES = 2 * 1024 * 1024; // 2MB
export const ALLOWED_PHOTO_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export type SignUpField = "fullName" | "department" | "faculty" | "password" | "photo";
export type SignInField = "fullName" | "password";

export interface SignUpInput {
  fullName: string;
  department: string;
  faculty: string;
  password: string;
}

export interface SignInInput {
  fullName: string;
  password: string;
}

export interface ValidationResult<TField extends string> {
  valid: boolean;
  fieldErrors: Partial<Record<TField, string>>;
}

export function validateSignUpFields(input: SignUpInput): ValidationResult<SignUpField> {
  const fieldErrors: Partial<Record<SignUpField, string>> = {};

  const fullName = input.fullName.trim();
  const department = input.department.trim();
  const faculty = input.faculty.trim();

  if (!fullName) {
    fieldErrors.fullName = "Full Name is required.";
  } else if (fullName.length > 120) {
    fieldErrors.fullName = "Full Name must be 120 characters or fewer.";
  }

  if (!department) {
    fieldErrors.department = "Department is required.";
  } else if (department.length > 120) {
    fieldErrors.department = "Department must be 120 characters or fewer.";
  }

  if (!faculty) {
    fieldErrors.faculty = "Faculty is required.";
  } else if (faculty.length > 120) {
    fieldErrors.faculty = "Faculty must be 120 characters or fewer.";
  }

  if (!input.password) {
    fieldErrors.password = "Password is required.";
  } else if (input.password.length < MIN_PASSWORD_LENGTH) {
    fieldErrors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

export function validateSignInFields(input: SignInInput): ValidationResult<SignInField> {
  const fieldErrors: Partial<Record<SignInField, string>> = {};

  if (!input.fullName.trim()) {
    fieldErrors.fullName = "Full Name is required.";
  }

  if (!input.password) {
    fieldErrors.password = "Password is required.";
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

export function validatePhotoFileMeta(file: {
  name: string;
  type: string;
  size: number;
}): string | null {
  if (file.size <= 0) {
    return "Uploaded photo file is empty.";
  }

  if (file.size > MAX_PHOTO_SIZE_BYTES) {
    return "Photo must be under 2MB.";
  }

  if (
    !ALLOWED_PHOTO_MIME_TYPES.includes(
      file.type as (typeof ALLOWED_PHOTO_MIME_TYPES)[number],
    )
  ) {
    return "Photo must be a valid image (JPG, PNG, WebP, or GIF).";
  }

  return null;
}

