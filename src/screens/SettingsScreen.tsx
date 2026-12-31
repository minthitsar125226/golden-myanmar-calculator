import { useState } from 'react';
import { Settings, Check, Palette, UserRound, Phone, Music2, Facebook, ExternalLink } from 'lucide-react';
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
    contact: language === 'my' ? 'အကြံပြုရန်နှင့် ဆွေးနွေးရန်' : 'Feedback & Discussion',
    contactDesc: language === 'my' ? 'အကြံပြုချက်များ၊ မေးမြန်းမှုများနှင့် ဆွေးနွေးလိုသည်များကို ဆက်သွယ်နိုင်ပါသည်။' : 'Contact us with suggestions, questions, or feedback.',
    phone: language === 'my' ? 'ဖုန်းဖြင့် ဆက်သွယ်ရန်' : 'Call',
    facebook: language === 'my' ? 'Facebook စာမျက်နှာ' : 'Facebook Page',
    tiktok: language === 'my' ? 'TikTok အကောင့်' : 'TikTok Account',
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

      <section className="settings-section bg-card border border-border space-y-3">
        <div className="flex items-center gap-2">
          <Palette size={17} className="text-primary" />
          <h2 className="text-sm font-semibold text-foreground">{t.appearance}</h2>
        </div>
        <p className="text-xs text-muted-foreground">{t.appearanceDesc}</p>
        <div className="grid grid-cols-2 gap-3">
          {APP_THEMES.map((item) => {
            const selected = theme === item.id;
            const themeDetail: Record<AppThemeId, string> = {
              'royal-gold': 'ရွှေရောင်အလှဆင်မှုနှင့် နက်ညိုရောင် Premium ပုံစံ',
              'minimal-light': 'Cream အဖြူရောင်၊ သန့်ရှင်းပေါ့ပါးပြီး ဖတ်ရလွယ်သောပုံစံ',
              'midnight-blue': 'နက်ပြာရောင်၊ ရွှေရောင် Highlight နှင့် ခေတ်မီပုံစံ',
              'emerald-luxury': 'မြစိမ်းရောင်နှင့် ရွှေရောင် Luxury အပြင်အဆင်',
              'classic-myanmar': 'ရိုးရာအညို၊ ကြေးဝါရောင်နှင့် အနုစိတ်ဘောင်ပုံစံ',
              'cute-pink': 'ပန်းရောင်နု၊ အဖြူရောင်နှင့် ဝိုင်းဝိုင်းနူးညံ့သော Cute ဒီဇိုင်း',
              'robot-tech': 'အပြာနက်၊ Neon အလင်းနှင့် စက်ရုပ်ဆန်သော Futuristic ဒီဇိုင်း',
            };
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected}
                aria-label={`${item.name} theme ${selected ? 'selected' : 'select'}`}
                onClick={() => setTheme(item.id as AppThemeId)}
                className={`theme-picker-card relative flex min-w-0 flex-col border text-left transition-all ${selected ? 'border-primary' : 'border-border hover:border-primary/50'}`}
              >
                <div
                  className="theme-picker-preview w-full"
                  style={{ background: item.swatches[0], color: item.swatches[1] }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="theme-picker-preview-caption" style={{ color: item.swatches[1] }}>SHWE PANTEIN</span>
                    <span className="flex h-5 w-5 items-center justify-center rounded-full border text-[10px]" style={{ borderColor: item.swatches[1], color: item.swatches[1] }}>
                      {selected ? <Check size={12} /> : '✦'}
                    </span>
                  </div>
                  <div>
                    <span className="theme-picker-preview-title block" style={{ color: item.swatches[1] }}>၁ ကျပ်သား</span>
                    <span className="theme-picker-preview-value block" style={{ color: item.swatches[1] }}>16.606 g</span>
                    <span className="theme-picker-preview-caption block" style={{ color: item.swatches[1] }}>ရွှေအလေးချိန်</span>
                  </div>
                  <div className="theme-picker-swatch w-full" style={{ background: item.swatches[1] }} />
                </div>
                <span className="flex w-full flex-1 flex-col gap-1 p-3">
                  <span className="flex items-center gap-1.5">
                    <span className="min-w-0 flex-1 text-xs font-bold text-foreground">{item.name}</span>
                    {selected && <Check size={14} className="shrink-0 text-primary" />}
                  </span>
                  <span className="text-[10px] leading-relaxed text-muted-foreground">{themeDetail[item.id]}</span>
                  <span className="mt-1 flex gap-1.5">
                    {item.swatches.map((color) => (
                      <span key={color} className="h-2.5 w-2.5 rounded-full border border-border/50" style={{ backgroundColor: color }} />
                    ))}
                  </span>
                </span>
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

      <section className="relative overflow-hidden bg-card rounded-2xl p-4 border border-border space-y-4">
        <div className="absolute -right-8 -top-8 w-28 h-28 rounded-full bg-primary/10 blur-2xl pointer-events-none" />
        <div className="relative flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-primary/15 border border-primary/20 flex items-center justify-center">
            <UserRound size={21} className="text-primary" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-foreground">{t.contact}</h2>
            <p className="text-xs text-muted-foreground mt-1">{t.contactDesc}</p>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-background/70 p-3">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1">Contact Person</p>
          <p className="text-base font-semibold text-foreground">MinThitSarAung</p>
        </div>

        <div className="grid gap-2">
          <a href="tel:09777429848" className="group flex items-center gap-3 rounded-xl border border-border bg-background p-3 transition-colors hover:border-primary/50 hover:bg-primary/5">
            <span className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-500"><Phone size={19} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-muted-foreground">{t.phone}</span>
              <span className="block text-sm font-semibold text-foreground">09777429848</span>
            </span>
            <ExternalLink size={15} className="text-muted-foreground group-hover:text-primary" />
          </a>

          <a href="https://www.tiktok.com/@thitsargoldsmith" target="_blank" rel="noopener noreferrer" className="group flex items-center gap-3 rounded-xl border border-border bg-background p-3 transition-colors hover:border-primary/50 hover:bg-primary/5">
            <span className="w-10 h-10 rounded-xl bg-black/5 dark:bg-white/10 flex items-center justify-center text-foreground"><Music2 size={20} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-muted-foreground">{t.tiktok}</span>
              <span className="block text-sm font-semibold text-foreground"> @thitsargoldsmith </span>
            </span>
            <ExternalLink size={15} className="text-muted-foreground group-hover:text-primary" />
          </a>

          <a href="https://www.facebook.com/ThitSarJewelleryGoldsmiths" target="_blank" rel="noopener noreferrer" className="group flex items-center gap-3 rounded-xl border border-border bg-background p-3 transition-colors hover:border-primary/50 hover:bg-primary/5">
            <span className="w-10 h-10 rounded-xl bg-blue-600/10 flex items-center justify-center text-blue-600"><Facebook size={20} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-muted-foreground">{t.facebook}</span>
              <span className="block text-sm font-semibold text-foreground">ThitSar Jewellery Goldsmiths</span>
            </span>
            <ExternalLink size={15} className="text-muted-foreground group-hover:text-primary" />
          </a>
        </div>
      </section>

      <AppFooter />
    </div>
  );
}
