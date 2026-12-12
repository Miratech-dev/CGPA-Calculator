export const SESSION_COOKIE_NAME = "cgpa_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

interface SessionPayload {
  userId: string;
  iat: number;
  exp: number;
}

const DEV_FALLBACK_SECRET = "dev-only-cgpa-calculator-session-secret-change-in-prod";

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET environment variable must be configured in production.");
  }
  return DEV_FALLBACK_SECRET;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importSigningKey(): Promise<CryptoKey> {
  const secretBytes = new TextEncoder().encode(getSessionSecret());
  return crypto.subtle.importKey(
    "raw",
    secretBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

/**
 * Creates an HMAC-SHA256 signed session token safe for Edge/Proxy and Node runtimes.
 */
export async function signSessionToken(
  userId: string,
  ttlSeconds: number = SESSION_TTL_SECONDS,
): Promise<string> {
  const now = Date.now();
  const payload: SessionPayload = {
    userId,
    iat: now,
    exp: now + ttlSeconds * 1000,
  };

  const payloadEncoded = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await importSigningKey();
  const signatureBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payloadEncoded),
  );
  const signatureEncoded = toBase64Url(new Uint8Array(signatureBuffer));

  return `${payloadEncoded}.${signatureEncoded}`;
}

/**
 * Verifies the HMAC-SHA256 signature and expiration of a session token.
 */
export async function verifySessionToken(
  token: string | undefined | null,
): Promise<{ userId: string; exp: number } | null> {
  if (!token || typeof token !== "string") {
    return null;
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return null;
  }

  const [payloadEncoded, signatureEncoded] = parts;
  if (!payloadEncoded || !signatureEncoded) {
    return null;
  }

  try {
    const key = await importSigningKey();
    const signatureBytes = fromBase64Url(signatureEncoded);
    const signatureArrayBuffer = new ArrayBuffer(signatureBytes.byteLength);
    new Uint8Array(signatureArrayBuffer).set(signatureBytes);

    const isValid = await crypto.subtle.verify(
      "HMAC",
      key,
      signatureArrayBuffer,
      new TextEncoder().encode(payloadEncoded),
    );

    if (!isValid) {
      return null;
    }

    const decodedJson = new TextDecoder().decode(fromBase64Url(payloadEncoded));
    const parsed = JSON.parse(decodedJson) as Partial<SessionPayload>;

    if (
      typeof parsed.userId !== "string" ||
      !parsed.userId ||
      typeof parsed.exp !== "number" ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }

    return { userId: parsed.userId, exp: parsed.exp };
  } catch {
    return null;
  }
}

