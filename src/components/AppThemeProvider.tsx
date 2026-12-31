import { createContext, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from "react";

export type AppThemeId = "royal-gold" | "minimal-light" | "midnight-blue" | "emerald-luxury" | "classic-myanmar" | "cute-pink" | "robot-tech";

type ThemeTokens = Record<string, string>;

export const APP_THEMES: { id: AppThemeId; name: string; description: string; swatches: string[]; tokens: ThemeTokens }[] = [
  {
    id: "royal-gold", name: "Royal Gold", description: "လက်ရှိ မူလအပြင်အဆင်",
    swatches: ["#1f100a", "#d9a928", "#3b2517"],
    tokens: { background:"24 60% 10%", foreground:"43 76% 52%", card:"24 50% 13%", "card-foreground":"43 76% 52%", popover:"24 50% 13%", "popover-foreground":"43 76% 52%", primary:"43 76% 52%", "primary-foreground":"0 0% 0%", secondary:"24 40% 18%", "secondary-foreground":"43 76% 52%", muted:"24 30% 18%", "muted-foreground":"43 40% 45%", accent:"43 30% 30%", "accent-foreground":"43 76% 52%", destructive:"0 84% 60%", "destructive-foreground":"0 0% 95%", border:"43 50% 25%", input:"24 45% 15%", ring:"43 76% 52%", gold:"43 76% 52%", "gold-muted":"43 30% 30%", "surface-1":"24 50% 13%", "surface-2":"24 40% 18%" }
  },
  {
    id: "minimal-light", name: "Minimal Light", description: "အဖြူနဲ့ Cream ရောင် သန့်ရှင်းတဲ့ပုံစံ",
    swatches: ["#faf8f2", "#b88725", "#eee8da"],
    tokens: { background:"45 33% 97%", foreground:"25 25% 16%", card:"0 0% 100%", "card-foreground":"25 25% 16%", popover:"0 0% 100%", "popover-foreground":"25 25% 16%", primary:"40 67% 42%", "primary-foreground":"0 0% 100%", secondary:"42 30% 91%", "secondary-foreground":"25 25% 20%", muted:"40 20% 92%", "muted-foreground":"25 10% 42%", accent:"42 38% 88%", "accent-foreground":"25 25% 20%", destructive:"0 72% 50%", "destructive-foreground":"0 0% 100%", border:"38 22% 84%", input:"40 25% 94%", ring:"40 67% 42%", gold:"40 67% 42%", "gold-muted":"40 30% 72%", "surface-1":"0 0% 100%", "surface-2":"42 30% 94%" }
  },
  {
    id: "midnight-blue", name: "Midnight Blue", description: "နက်ပြာရောင်နဲ့ ရွှေရောင်",
    swatches: ["#0b1426", "#e0b84d", "#172641"],
    tokens: { background:"220 48% 9%", foreground:"43 72% 66%", card:"220 42% 13%", "card-foreground":"43 65% 72%", popover:"220 42% 13%", "popover-foreground":"43 65% 72%", primary:"43 72% 58%", "primary-foreground":"220 48% 9%", secondary:"218 35% 20%", "secondary-foreground":"43 65% 72%", muted:"218 30% 18%", "muted-foreground":"215 18% 62%", accent:"215 38% 27%", "accent-foreground":"43 65% 72%", destructive:"0 68% 55%", "destructive-foreground":"0 0% 100%", border:"215 32% 28%", input:"220 36% 16%", ring:"43 72% 58%", gold:"43 72% 58%", "gold-muted":"215 38% 34%", "surface-1":"220 42% 13%", "surface-2":"218 35% 20%" }
  },
  {
    id: "emerald-luxury", name: "Emerald Luxury", description: "မြစိမ်းနဲ့ ရွှေရောင် ဇိမ်ခံပုံစံ",
    swatches: ["#09251f", "#dfbd55", "#123b31"],
    tokens: { background:"165 55% 9%", foreground:"44 68% 65%", card:"165 42% 13%", "card-foreground":"44 62% 72%", popover:"165 42% 13%", "popover-foreground":"44 62% 72%", primary:"44 68% 57%", "primary-foreground":"165 55% 8%", secondary:"164 35% 20%", "secondary-foreground":"44 62% 72%", muted:"164 28% 18%", "muted-foreground":"150 16% 62%", accent:"160 35% 27%", "accent-foreground":"44 62% 72%", destructive:"0 68% 55%", "destructive-foreground":"0 0% 100%", border:"155 30% 27%", input:"165 35% 16%", ring:"44 68% 57%", gold:"44 68% 57%", "gold-muted":"160 30% 34%", "surface-1":"165 42% 13%", "surface-2":"164 35% 20%" }
  },
  {
    id: "classic-myanmar", name: "Classic Myanmar", description: "ရိုးရာအညိုနဲ့ ကြေးဝါရောင်",
    swatches: ["#26180f", "#c58b48", "#49301d"],
    tokens: { background:"27 42% 11%", foreground:"34 55% 68%", card:"27 38% 15%", "card-foreground":"34 52% 72%", popover:"27 38% 15%", "popover-foreground":"34 52% 72%", primary:"34 55% 56%", "primary-foreground":"27 42% 10%", secondary:"27 32% 23%", "secondary-foreground":"34 52% 72%", muted:"27 25% 20%", "muted-foreground":"30 20% 58%", accent:"30 35% 31%", "accent-foreground":"34 52% 72%", destructive:"0 68% 55%", "destructive-foreground":"0 0% 100%", border:"31 32% 31%", input:"27 32% 18%", ring:"34 55% 56%", gold:"34 55% 56%", "gold-muted":"30 35% 38%", "surface-1":"27 38% 15%", "surface-2":"27 32% 23%" }
  },
  {
    id: "cute-pink", name: "Cute Pink", description: "ပန်းရောင်နုနှင့် အဖြူရောင် ချစ်စရာပုံစံ",
    swatches: ["#fff1f6", "#e879a8", "#ffd6e5"],
    tokens: { background:"340 100% 98%", foreground:"334 48% 31%", card:"0 0% 100%", "card-foreground":"334 48% 27%", popover:"0 0% 100%", "popover-foreground":"334 48% 27%", primary:"334 72% 62%", "primary-foreground":"0 0% 100%", secondary:"336 100% 94%", "secondary-foreground":"334 48% 27%", muted:"336 55% 94%", "muted-foreground":"334 20% 47%", accent:"336 85% 90%", "accent-foreground":"334 48% 27%", destructive:"0 72% 52%", "destructive-foreground":"0 0% 100%", border:"336 48% 86%", input:"336 55% 96%", ring:"334 72% 62%", gold:"334 72% 62%", "gold-muted":"336 50% 78%", "surface-1":"0 0% 100%", "surface-2":"336 100% 96%" }
  },
  {
    id: "robot-tech", name: "Robot Tech", description: "သိပ္ပံဆန်သော နည်းပညာနှင့် AI စက်ရုပ်ပုံစံ",
    swatches: ["#071827", "#32d7e8", "#15364b"],
    tokens: { background:"205 68% 8%", foreground:"185 82% 67%", card:"205 55% 12%", "card-foreground":"185 70% 72%", popover:"205 55% 12%", "popover-foreground":"185 70% 72%", primary:"185 78% 52%", "primary-foreground":"205 68% 8%", secondary:"202 48% 19%", "secondary-foreground":"185 70% 72%", muted:"202 38% 17%", "muted-foreground":"195 28% 62%", accent:"190 55% 24%", "accent-foreground":"185 70% 72%", destructive:"0 72% 55%", "destructive-foreground":"0 0% 100%", border:"188 55% 30%", input:"205 48% 15%", ring:"185 78% 52%", gold:"185 78% 52%", "gold-muted":"190 45% 35%", "surface-1":"205 55% 12%", "surface-2":"202 48% 19%" }
  }
];

const STORAGE_KEY = "goldsmith-app-theme-v1";
const ThemeContext = createContext<{ theme: AppThemeId; setTheme: (theme: AppThemeId) => void }>({
  theme: "royal-gold",
  setTheme: () => undefined,
});

export function readSavedTheme(): AppThemeId {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return APP_THEMES.some((item) => item.id === saved) ? (saved as AppThemeId) : "royal-gold";
  } catch {
    return "royal-gold";
  }
}

function applyTheme(themeId: AppThemeId) {
  if (typeof document === "undefined") return;
  const selected = APP_THEMES.find((item) => item.id === themeId) ?? APP_THEMES[0];
  const root = document.documentElement;
  Object.entries(selected.tokens).forEach(([key, value]) => root.style.setProperty(`--${key}`, value));
  const themeShape: Record<AppThemeId, { radius: string; shadow: string }> = {
    "royal-gold": { radius: "0.9rem", shadow: "0 10px 28px hsl(0 0% 0% / 0.24)" },
    "minimal-light": { radius: "0.7rem", shadow: "0 2px 10px hsl(25 25% 20% / 0.05)" },
    "midnight-blue": { radius: "1.1rem", shadow: "0 12px 32px hsl(220 70% 3% / 0.42)" },
    "emerald-luxury": { radius: "1.25rem", shadow: "0 14px 34px hsl(165 65% 3% / 0.34)" },
    "classic-myanmar": { radius: "0.45rem", shadow: "0 5px 16px hsl(20 45% 3% / 0.28)" },
    "cute-pink": { radius: "1.35rem", shadow: "0 10px 28px hsl(334 55% 55% / 0.13)" },
    "robot-tech": { radius: "0.7rem", shadow: "0 0 22px hsl(185 78% 52% / 0.12)" },
  };
  root.style.setProperty("--radius", themeShape[selected.id].radius);
  root.style.setProperty("--theme-card-shadow", themeShape[selected.id].shadow);
  root.dataset.theme = selected.id;
  root.style.colorScheme = selected.id === "minimal-light" ? "light" : "dark";
}

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<AppThemeId>(readSavedTheme);

  useLayoutEffect(() => {
    applyTheme(theme);
    try { localStorage.setItem(STORAGE_KEY, theme); } catch { /* Storage may be unavailable in private mode. */ }
  }, [theme]);

  const value = useMemo(() => ({
    theme,
    setTheme: (next: AppThemeId) => setThemeState(APP_THEMES.some((item) => item.id === next) ? next : "royal-gold"),
  }), [theme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  return useContext(ThemeContext);
}
