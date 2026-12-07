import type { CorsOptions } from "cors";

const VERCEL_PROJECT_PREVIEW_REGEX =
  /^https:\/\/siglab-ufs(-[a-z0-9-]+)?\.vercel\.app$/i;

function parseAllowedOrigins(raw: string | undefined, nodeEnv: string): string[] {
  const fallback = nodeEnv === "production" ? "" : "http://localhost:5173";
  return (raw ?? fallback)
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function isOriginAllowed(
  origin: string | undefined,
  rawAllowed?: string,
  nodeEnv: string = process.env.NODE_ENV ?? "development"
): boolean {
  if (!origin) {
    return true;
  }

  const allowedOrigins = parseAllowedOrigins(rawAllowed, nodeEnv);
  if (allowedOrigins.includes(origin)) {
    return true;
  }

  if (VERCEL_PROJECT_PREVIEW_REGEX.test(origin)) {
    return true;
  }

  if (nodeEnv !== "production") {
    try {
      const url = new URL(origin);
      if (
        (url.hostname === "localhost" || url.hostname === "127.0.0.1") &&
        url.protocol === "http:"
      ) {
        return true;
      }
    } catch {
      return false;
    }
  }

  return false;
}

export function createCorsOptions(): CorsOptions {
  return {
    origin(origin, callback) {
      if (isOriginAllowed(origin, process.env.CORS_ORIGIN, process.env.NODE_ENV)) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origem CORS não permitida: ${origin ?? "desconhecida"}`));
    },
    credentials: false,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  };
}
