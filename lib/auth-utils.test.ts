import { describe, expect, it } from "vitest";
import {
  createDbRateLimiter,
  type LoginAttemptRecord,
  type LoginAttemptStore,
} from "./rate-limit";
import { signSessionToken, verifySessionToken } from "./session-token";
import { detectImageType, sanitizeFilenameBase } from "./uploads";
import {
  MAX_PHOTO_SIZE_BYTES,
  validatePhotoFileMeta,
  validateSignInFields,
  validateSignUpFields,
} from "./validation";

describe("auth validation", () => {
  it("validates required sign-up fields and password length", () => {
    const invalid = validateSignUpFields({
      fullName: "   ",
      department: "",
      faculty: "Engineering",
      password: "123",
    });

    expect(invalid.valid).toBe(false);
    expect(invalid.fieldErrors.fullName).toBeDefined();
    expect(invalid.fieldErrors.department).toBeDefined();
    expect(invalid.fieldErrors.faculty).toBeUndefined();
    expect(invalid.fieldErrors.password).toContain("6");

    const valid = validateSignUpFields({
      fullName: "Ada Lovelace",
      department: "Computer Science",
      faculty: "Computing",
      password: "secret123",
    });
    expect(valid.valid).toBe(true);
    expect(valid.fieldErrors).toEqual({});
  });

  it("validates sign-in fields", () => {
    const invalid = validateSignInFields({ fullName: "", password: "" });
    expect(invalid.valid).toBe(false);
    expect(invalid.fieldErrors.fullName).toBeDefined();
    expect(invalid.fieldErrors.password).toBeDefined();

    const valid = validateSignInFields({ fullName: "Ada Lovelace", password: "secret" });
    expect(valid.valid).toBe(true);
  });

  it("validates photo size under 2MB and image mime types", () => {
    expect(
      validatePhotoFileMeta({
        name: "avatar.png",
        type: "image/png",
        size: 1024,
      }),
    ).toBeNull();

    expect(
      validatePhotoFileMeta({
        name: "huge.png",
        type: "image/png",
        size: MAX_PHOTO_SIZE_BYTES + 1,
      }),
    ).toContain("2MB");

    expect(
      validatePhotoFileMeta({
        name: "script.svg",
        type: "image/svg+xml",
        size: 512,
      }),
    ).toContain("valid image");
  });
});

describe("upload sanitization and magic byte detection", () => {
  it("sanitizes filenames against traversal and unsafe characters", () => {
    expect(sanitizeFilenameBase("../../evil path/My Photo (1).png")).toBe("my-photo-1");
    expect(sanitizeFilenameBase("...png")).toBe("photo");
  });

  it("detects valid image magic bytes and rejects non-images", () => {
    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    expect(detectImageType(pngHeader)).toEqual({ ext: "png", mime: "image/png" });

    const jpgHeader = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(detectImageType(jpgHeader)).toEqual({ ext: "jpg", mime: "image/jpeg" });

    const fakeHtml = Buffer.from("<html><script>alert(1)</script></html>");
    expect(detectImageType(fakeHtml)).toBeNull();
  });
});

describe("session tokens", () => {
  it("signs and verifies valid tokens and rejects tampered or expired tokens", async () => {
    const token = await signSessionToken("user_123", 60);
    const verified = await verifySessionToken(token);
    expect(verified?.userId).toBe("user_123");

    const tampered = `${token.slice(0, -4)}aaaa`;
    expect(await verifySessionToken(tampered)).toBeNull();

    const expired = await signSessionToken("user_123", -1);
    expect(await verifySessionToken(expired)).toBeNull();
  });
});

describe("database-backed rate limiter", () => {
  it("blocks requests exceeding maxAttempts within the window and resets after window or explicit reset", async () => {
    const records = new Map<string, LoginAttemptRecord>();
    const fakeStore: LoginAttemptStore = {
      async get(identifier) {
        return records.get(identifier) ?? null;
      },
      async increment(identifier, windowMs, nowMs) {
        const existing = records.get(identifier);
        if (!existing || nowMs - existing.windowStart.getTime() >= windowMs) {
          const created = { identifier, count: 1, windowStart: new Date(nowMs) };
          records.set(identifier, created);
          return created;
        }
        const updated = { ...existing, count: existing.count + 1 };
        records.set(identifier, updated);
        return updated;
      },
      async reset(identifier) {
        records.delete(identifier);
      },
    };

    const limiter = createDbRateLimiter(
      { windowMs: 60_000, maxAttempts: 3 },
      fakeStore,
    );
    const t0 = 1_000_000;

    expect((await limiter.check("ip:user", t0)).allowed).toBe(true);
    expect((await limiter.record("ip:user", t0)).remaining).toBe(2);
    expect((await limiter.check("ip:user", t0 + 1000)).allowed).toBe(true);
    expect((await limiter.record("ip:user", t0 + 1000)).remaining).toBe(1);
    expect((await limiter.check("ip:user", t0 + 2000)).allowed).toBe(true);
    expect((await limiter.record("ip:user", t0 + 2000)).remaining).toBe(0);

    const blocked = await limiter.check("ip:user", t0 + 3000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // After the window passes, attempts are allowed again
    expect((await limiter.check("ip:user", t0 + 61_000)).allowed).toBe(true);

    // Explicit reset clears the stored attempt record
    await limiter.reset("ip:user");
    expect(records.has("ip:user")).toBe(false);
  });
});
