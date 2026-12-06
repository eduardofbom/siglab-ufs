import cors from "cors";

const configuredOrigins = (process.env.CORS_ORIGIN ?? "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const vercelProjectSlug = process.env.VERCEL_PROJECT_SLUG?.trim().toLowerCase();

function isAllowedVercelProjectOrigin(origin: string): boolean {
  if (!vercelProjectSlug) return false;

  try {
    const url = new URL(origin);
    const hostname = url.hostname.toLowerCase();

    return (
      url.protocol === "https:" &&
      hostname.endsWith(".vercel.app") &&
      (hostname === `${vercelProjectSlug}.vercel.app` ||
        hostname.startsWith(`${vercelProjectSlug}-`))
    );
  } catch {
    return false;
  }
}

export const corsMiddleware = cors({
  origin(origin, callback) {
    // Permite chamadas sem Origin, como comunicação servidor-servidor.
    if (!origin) return callback(null, true);

    if (
      configuredOrigins.includes(origin) ||
      isAllowedVercelProjectOrigin(origin)
    ) {
      return callback(null, true);
    }

    return callback(new Error("Origem não permitida pelo CORS"));
  },
  methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
});
