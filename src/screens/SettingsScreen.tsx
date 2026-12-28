import { useState } from 'react';
import { Settings, Check, Palette } from 'lucide-react';
import { AppFooter } from '@/components/AppFooter';
import { APP_THEMES, useAppTheme, type AppThemeId } from '@/components/AppThemeProvider';

const LANG_STORAGE_KEY = 'app_language';

export function getAppTheme(): 'dark' | 'light' {
  return localStorage.getItem('goldsmith-app-theme-v1') === 'minimal-light' ? 'light' : 'dark';
}

export function getAppLanguage(): 'my' | 'en' {
  return (localStorage.getItem(LANG_STORAGE_KEY) as 'my' | 'en') || 'my';
}

export function SettingsScreen() {
  const [language, setLanguage] = useState<'my' | 'en'>(getAppLanguage());
  const { theme, setTheme } = useAppTheme();

  const toggleLanguage = (next: 'my' | 'en') => {
    setLanguage(next);
    localStorage.setItem(LANG_STORAGE_KEY, next);
  };

  const t = {
    title: language === 'my' ? 'ဆက်တင်များ' : 'Settings',
    subtitle: language === 'my' ? 'App စီမံခန့်ခွဲမှု' : 'App Configuration',
    appearance: language === 'my' ? 'အသွင်အပြင်ပုံစံ' : 'App Style',
    appearanceDesc: language === 'my' ? 'ကြိုက်နှစ်သက်ရာ ဒီဇိုင်းကို ရွေးချယ်ပါ။ ချက်ချင်းပြောင်းလဲပါမည်။' : 'Choose a design. Changes apply instantly.',
    lang: language === 'my' ? 'ဘာသာစကား' : 'Language',
  };

  return (
    <div className="px-4 py-6 space-y-4 h-[calc(100vh-80px)] overflow-y-auto">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
          <Settings size={20} className="text-primary" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-foreground">{t.title}</h1>
          <p className="text-xs text-muted-foreground">{t.subtitle}</p>
        </div>
      </div>

      <section className="bg-card rounded-2xl p-4 border border-border space-y-3">
        <div className="flex items-center gap-2">
          <Palette size={17} className="text-primary" />
          <h2 className="text-sm font-semibold text-foreground">{t.appearance}</h2>
        </div>
        <p className="text-xs text-muted-foreground">{t.appearanceDesc}</p>
        <div className="grid grid-cols-1 gap-2">
          {APP_THEMES.map((item) => {
            const selected = theme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setTheme(item.id as AppThemeId)}
                className={`w-full flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${selected ? 'border-primary bg-primary/10 ring-1 ring-primary/30' : 'border-border bg-background hover:bg-muted/60'}`}
              >
                <span className="flex shrink-0 overflow-hidden rounded-lg border border-border">
                  {item.swatches.map((color) => <span key={color} className="h-10 w-4" style={{ backgroundColor: color }} />)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-foreground">{item.name}</span>
                  <span className="block text-[11px] text-muted-foreground">{item.description}</span>
                </span>
                {selected && <Check size={18} className="shrink-0 text-primary" />}
              </button>
            );
          })}
        </div>
      </section>

      <section className="bg-card rounded-2xl p-4 border border-border space-y-3">
        <h2 className="text-sm font-semibold text-foreground">{t.lang}</h2>
        <div className="flex gap-2">
          {[
            { id: 'my' as const, label: 'မြန်မာ', flag: '🇲🇲' },
            { id: 'en' as const, label: 'English', flag: '🇬🇧' },
          ].map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => toggleLanguage(l.id)}
              aria-pressed={language === l.id}
              className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-medium transition-all ${language === l.id ? 'bg-primary text-primary-foreground' : 'bg-input text-muted-foreground'}`}
            >
              <span>{l.flag}</span> {l.label}
            </button>
          ))}
        </div>
      </section>

      <AppFooter />
    </div>
  );
}
