import { afterEach, describe, expect, it } from "vitest";
import { APP_THEMES, readSavedTheme } from "./AppThemeProvider";

describe("app theme configuration", () => {
  afterEach(() => localStorage.clear());

  it("provides seven distinct complete theme presets", () => {
    expect(APP_THEMES).toHaveLength(7);
    expect(new Set(APP_THEMES.map((theme) => theme.id)).size).toBe(7);
    for (const theme of APP_THEMES) {
      expect(theme.tokens.background).toBeTruthy();
      expect(theme.tokens.foreground).toBeTruthy();
      expect(theme.tokens.card).toBeTruthy();
      expect(theme.tokens.primary).toBeTruthy();
      expect(theme.tokens.border).toBeTruthy();
    }
  });

  it("defaults to the existing Royal Gold appearance", () => {
    expect(readSavedTheme()).toBe("royal-gold");
  });

  it("restores a saved valid theme", () => {
    localStorage.setItem("goldsmith-app-theme-v1", "emerald-luxury");
    expect(readSavedTheme()).toBe("emerald-luxury");
  });

  it("falls back safely for an unknown saved theme", () => {
    localStorage.setItem("goldsmith-app-theme-v1", "not-a-real-theme");
    expect(readSavedTheme()).toBe("royal-gold");
  });
});
