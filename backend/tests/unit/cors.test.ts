import { describe, expect, it } from "vitest";
import { isOriginAllowed } from "../../src/config/cors";

describe("CORS policy", () => {
  it("permite localhost em dev, origens configuradas e previews do projeto siglab-ufs na Vercel", () => {
    expect(isOriginAllowed(undefined)).toBe(true);
    expect(isOriginAllowed("http://localhost:5173", undefined, "development")).toBe(
      true
    );
    expect(
      isOriginAllowed("https://siglab.ufs.br", "https://siglab.ufs.br", "production")
    ).toBe(true);
    expect(
      isOriginAllowed(
        "https://siglab-ufs-git-feat.vercel.app",
        "https://siglab.ufs.br",
        "production"
      )
    ).toBe(true);
  });

  it("bloqueia origens externas, subdomínios vercel de terceiros e localhost em produção", () => {
    expect(
      isOriginAllowed("https://evil.example.com", "http://localhost:5173", "development")
    ).toBe(false);
    expect(
      isOriginAllowed("https://attacker.vercel.app", "https://siglab.ufs.br", "production")
    ).toBe(false);
    expect(
      isOriginAllowed("http://localhost:5173", "https://siglab.ufs.br", "production")
    ).toBe(false);
    expect(isOriginAllowed("http://localhost:5173", undefined, "production")).toBe(
      false
    );
  });
});
