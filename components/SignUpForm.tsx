"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useRef, useState } from "react";
import {
  ALLOWED_PHOTO_MIME_TYPES,
  MIN_PASSWORD_LENGTH,
  type SignUpField,
  validatePhotoFileMeta,
  validateSignUpFields,
} from "@/lib/validation";
import { useToast } from "./ToastProvider";

interface SignUpResponse {
  error?: string;
  fieldErrors?: Partial<Record<SignUpField, string>>;
}

export function SignUpForm() {
  const router = useRouter();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState("");
  const [department, setDepartment] = useState("");
  const [faculty, setFaculty] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Partial<Record<SignUpField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
    };
  }, [photoPreviewUrl]);

  function clearFieldError(field: SignUpField) {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function handlePhotoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;

    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
      setPhotoPreviewUrl(null);
    }

    if (!file) {
      setPhotoFile(null);
      clearFieldError("photo");
      return;
    }

    const photoError = validatePhotoFileMeta({
      name: file.name,
      type: file.type,
      size: file.size,
    });

    if (photoError) {
      setPhotoFile(null);
      event.target.value = "";
      setFieldErrors((prev) => ({ ...prev, photo: photoError }));
      showToast(photoError, "error");
      return;
    }

    clearFieldError("photo");
    setPhotoFile(file);
    setPhotoPreviewUrl(URL.createObjectURL(file));
  }

  function handleRemovePhoto() {
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
    }
    setPhotoPreviewUrl(null);
    setPhotoFile(null);
    clearFieldError("photo");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const validation = validateSignUpFields({
      fullName,
      department,
      faculty,
      password,
    });

    const nextErrors: Partial<Record<SignUpField, string>> = {
      ...validation.fieldErrors,
    };

    if (photoFile) {
      const photoError = validatePhotoFileMeta({
        name: photoFile.name,
        type: photoFile.type,
        size: photoFile.size,
      });
      if (photoError) {
        nextErrors.photo = photoError;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      showToast("Please check the highlighted form fields.", "error");
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("fullName", fullName.trim());
      formData.append("department", department.trim());
      formData.append("faculty", faculty.trim());
      formData.append("password", password);
      if (photoFile) {
        formData.append("photo", photoFile);
      }

      const response = await fetch("/api/auth/signup", {
        method: "POST",
        body: formData,
      });

      const data = (await response.json().catch(() => ({}))) as SignUpResponse;

      if (!response.ok) {
        if (data.fieldErrors) {
          setFieldErrors(data.fieldErrors);
        }
        const message = data.error || "Unable to create your account.";
        setFormError(message);
        showToast(message, "error");
        return;
      }

      showToast("Account created! Welcome to CGPA Calculator.", "success");
      router.push("/dashboard");
      router.refresh();
    } catch {
      const message = "Network error while creating your account. Please try again.";
      setFormError(message);
      showToast(message, "error");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800"
        >
          {formError}
        </div>
      ) : null}

      <div>
        <label htmlFor="fullName" className="block text-sm font-medium text-slate-700">
          Full Name <span className="text-rose-600">*</span>
        </label>
        <input
          id="fullName"
          name="fullName"
          type="text"
          autoComplete="name"
          required
          value={fullName}
          onChange={(e) => {
            setFullName(e.target.value);
            clearFieldError("fullName");
          }}
          aria-invalid={Boolean(fieldErrors.fullName)}
          aria-describedby={fieldErrors.fullName ? "fullName-error" : undefined}
          placeholder="e.g. Ada Lovelace"
          className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none transition ${
            fieldErrors.fullName
              ? "border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
              : "border-slate-300 bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20"
          }`}
        />
        {fieldErrors.fullName ? (
          <p id="fullName-error" className="mt-1.5 text-xs font-medium text-rose-600">
            {fieldErrors.fullName}
          </p>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="department" className="block text-sm font-medium text-slate-700">
            Department <span className="text-rose-600">*</span>
          </label>
          <input
            id="department"
            name="department"
            type="text"
            required
            value={department}
            onChange={(e) => {
              setDepartment(e.target.value);
              clearFieldError("department");
            }}
            aria-invalid={Boolean(fieldErrors.department)}
            aria-describedby={fieldErrors.department ? "department-error" : undefined}
            placeholder="e.g. Computer Science"
            className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none transition ${
              fieldErrors.department
                ? "border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                : "border-slate-300 bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20"
            }`}
          />
          {fieldErrors.department ? (
            <p id="department-error" className="mt-1.5 text-xs font-medium text-rose-600">
              {fieldErrors.department}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="faculty" className="block text-sm font-medium text-slate-700">
            Faculty <span className="text-rose-600">*</span>
          </label>
          <input
            id="faculty"
            name="faculty"
            type="text"
            required
            value={faculty}
            onChange={(e) => {
              setFaculty(e.target.value);
              clearFieldError("faculty");
            }}
            aria-invalid={Boolean(fieldErrors.faculty)}
            aria-describedby={fieldErrors.faculty ? "faculty-error" : undefined}
            placeholder="e.g. Computing"
            className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none transition ${
              fieldErrors.faculty
                ? "border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                : "border-slate-300 bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20"
            }`}
          />
          {fieldErrors.faculty ? (
            <p id="faculty-error" className="mt-1.5 text-xs font-medium text-rose-600">
              {fieldErrors.faculty}
            </p>
          ) : null}
        </div>
      </div>

      <div>
        <label htmlFor="password" className="block text-sm font-medium text-slate-700">
          Password <span className="text-rose-600">*</span>
        </label>
        <div className="relative mt-1.5">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD_LENGTH}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              clearFieldError("password");
            }}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={
              fieldErrors.password ? "password-error" : "password-hint"
            }
            placeholder="At least 6 characters"
            className={`w-full rounded-xl border py-2.5 pl-3.5 pr-16 text-sm text-slate-900 placeholder-slate-400 outline-none transition ${
              fieldErrors.password
                ? "border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                : "border-slate-300 bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20"
            }`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
        {fieldErrors.password ? (
          <p id="password-error" className="mt-1.5 text-xs font-medium text-rose-600">
            {fieldErrors.password}
          </p>
        ) : (
          <p id="password-hint" className="mt-1 text-xs text-slate-500">
            Minimum {MIN_PASSWORD_LENGTH} characters.
          </p>
        )}
      </div>

      <div>
        <label htmlFor="photo" className="block text-sm font-medium text-slate-700">
          Photo <span className="font-normal text-slate-400">(optional)</span>
        </label>
        <div className="mt-1.5 flex items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3">
          {photoPreviewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photoPreviewUrl}
              alt="Selected profile preview"
              className="h-12 w-12 shrink-0 rounded-full border border-slate-200 object-cover"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-200/80 text-xs font-semibold text-slate-500">
              IMG
            </div>
          )}

          <div className="min-w-0 flex-1">
            <input
              ref={fileInputRef}
              id="photo"
              name="photo"
              type="file"
              accept={ALLOWED_PHOTO_MIME_TYPES.join(",")}
              onChange={handlePhotoChange}
              aria-invalid={Boolean(fieldErrors.photo)}
              aria-describedby={fieldErrors.photo ? "photo-error" : "photo-hint"}
              className="block w-full text-xs text-slate-600 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
            />
            <p id="photo-hint" className="mt-1 text-xs text-slate-500">
              JPG, PNG, WebP, or GIF under 2MB.
            </p>
          </div>

          {photoFile ? (
            <button
              type="button"
              onClick={handleRemovePhoto}
              className="shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
            >
              Remove
            </button>
          ) : null}
        </div>
        {fieldErrors.photo ? (
          <p id="photo-error" className="mt-1.5 text-xs font-medium text-rose-600">
            {fieldErrors.photo}
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full cursor-pointer rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? "Creating account..." : "Create Account"}
      </button>

      <p className="pt-1 text-center text-sm text-slate-600">
        Already have an account?{" "}
        <Link
          href="/sign-in"
          className="font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}

