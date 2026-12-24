import { useState, useEffect } from 'react';
import { Settings, Eye, EyeOff, Check, ExternalLink, Globe, Palette } from 'lucide-react';
import { AppFooter } from '@/components/AppFooter';
import { APP_THEMES, useAppTheme, type AppThemeId } from '@/components/AppThemeProvider';
import { checkArCoreDepthSupport, type ArCoreDepthSupport } from '@/lib/arCoreDepth';

const API_KEY_STORAGE_KEY = 'gemini_api_key';
const LANG_STORAGE_KEY = 'app_language';

export function getGeminiApiKey(): string | null {
  return localStorage.getItem(API_KEY_STORAGE_KEY);
}

export function getAppTheme(): 'dark' | 'light' {
  return localStorage.getItem('goldsmith-app-theme-v1') === 'minimal-light' ? 'light' : 'dark';
}

export function getAppLanguage(): 'my' | 'en' {
  return (localStorage.getItem(LANG_STORAGE_KEY) as 'my' | 'en') || 'my';
}

export function SettingsScreen() {
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [saved, setSaved] = useState(false);
  const [hasExisting, setHasExisting] = useState(false);
  const [language, setLanguage] = useState<'my' | 'en'>(getAppLanguage());
  const [arDepthResult, setArDepthResult] = useState<ArCoreDepthSupport | null>(null);
  const [arDepthLoading, setArDepthLoading] = useState(false);
  const { theme, setTheme } = useAppTheme();

  useEffect(() => {
    const stored = localStorage.getItem(API_KEY_STORAGE_KEY);
    if (stored) {
      setApiKey(stored);
      setHasExisting(true);
    }
  }, []);

  const handleSave = () => {
    const trimmed = apiKey.trim();
    if (trimmed) {
      localStorage.setItem(API_KEY_STORAGE_KEY, trimmed);
      setHasExisting(true);
    } else {
      localStorage.removeItem(API_KEY_STORAGE_KEY);
      setHasExisting(false);
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleClear = () => {
    localStorage.removeItem(API_KEY_STORAGE_KEY);
    setApiKey('');
    setHasExisting(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const runArCoreDepthCheck = async () => {
    setArDepthLoading(true);
    setArDepthResult(null);
    try {
      setArDepthResult(await checkArCoreDepthSupport());
    } finally {
      setArDepthLoading(false);
    }
  };

  const toggleLanguage = (next: 'my' | 'en') => {
    setLanguage(next);
    localStorage.setItem(LANG_STORAGE_KEY, next);
  };

  const t = {
    title: language === 'my' ? 'ဆက်တင်များ' : 'Settings',
    subtitle: language === 'my' ? 'App စီမံခန့်ခွဲမှု' : 'App Configuration',
    apiTitle: 'Google Gemini API Key',
    apiDesc: language === 'my' ? 'အမရာ AI လမ်းညွှန်အတွက် Gemini API Key ထည့်သွင်းပါ။' : 'Enter your Gemini API Key for the Amara AI assistant.',
    save: language === 'my' ? 'သိမ်းဆည်းမည်' : 'Save',
    saved: language === 'my' ? 'သိမ်းဆည်းပြီး' : 'Saved',
    clear: language === 'my' ? 'ဖျက်မည်' : 'Clear',
    connected: language === 'my' ? 'API Key ချိတ်ဆက်ထားပြီး' : 'API Key connected',
    howTo: language === 'my' ? 'API Key ရယူနည်း' : 'How to get API Key',
    goTo: language === 'my' ? 'Google AI Studio သို့ သွားမည်' : 'Go to Google AI Studio',
    privacy: language === 'my' ? '🛡️ သင့် API Key ကို ဤစက်ပေါ်တွင်သာ သိမ်းဆည်းထားပြီး မည်သည့်နေရာသို့မျှ မပို့ပါ။' : '🛡️ Your API Key is stored only on this device and never sent anywhere.',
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

      <section className="bg-card rounded-2xl p-5 space-y-4 border border-border">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-foreground">{t.apiTitle}</h2>
          <p className="text-xs text-muted-foreground">{t.apiDesc}</p>
        </div>

        <div className="relative">
          <input
            type={showKey ? 'text' : 'password'}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="AIzaSy..."
            autoComplete="off"
            className="w-full bg-background rounded-xl px-4 py-3 pr-12 text-sm text-foreground border border-border outline-none focus:ring-2 focus:ring-primary/50 font-mono"
          />
          <button
            type="button"
            aria-label={showKey ? 'Hide API key' : 'Show API key'}
            onClick={() => setShowKey(!showKey)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
          >
            {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 bg-primary text-primary-foreground py-2.5 rounded-xl text-sm font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
          >
            {saved ? <Check size={16} /> : null}
            {saved ? t.saved : t.save}
          </button>
          {hasExisting && (
            <button
              type="button"
              onClick={handleClear}
              className="px-4 py-2.5 rounded-xl text-sm text-destructive border border-destructive/30 hover:bg-destructive/10 transition-colors"
            >
              {t.clear}
            </button>
          )}
        </div>

        {hasExisting && (
          <div className="flex items-center gap-2 text-xs text-emerald-500">
            <div className="w-2 h-2 rounded-full bg-emerald-500" />
            {t.connected}
          </div>
        )}
      </section>

      <section className="bg-card rounded-2xl p-5 space-y-3 border border-border">
        <h2 className="text-sm font-semibold text-foreground">{t.howTo}</h2>
        <ol className="text-xs text-muted-foreground space-y-2 list-decimal list-inside">
          <li>Google AI Studio သို့ သွားပါ</li>
          <li>"Get API Key" ကို နှိပ်ပါ</li>
          <li>API Key အသစ် ဖန်တီးပါ</li>
          <li>Key ကို ကူးယူပြီး အထက်တွင် ထည့်သွင်းပါ</li>
        </ol>
        <a
          href="https://aistudio.google.com/apikey"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline"
        >
          {t.goTo} <ExternalLink size={12} />
        </a>
      </section>


      <section className="bg-card rounded-2xl p-5 space-y-3 border border-border">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-foreground">
            {language === 'my' ? 'ARCore Depth စမ်းသပ်မှု' : 'ARCore Depth Compatibility'}
          </h2>
          <p className="text-xs text-muted-foreground">
            {language === 'my'
              ? 'ဒီစစ်ဆေးမှုက ဖုန်းမှာ ARCore Depth support ရှိမရှိသာ စစ်မယ်။ Depth image ကို မဖတ်သေးပါ။'
              : 'Checks whether this Android device supports ARCore Depth. It does not capture a depth image yet.'}
          </p>
        </div>
        <button
          type="button"
          disabled={arDepthLoading}
          onClick={runArCoreDepthCheck}
          className="w-full bg-primary text-primary-foreground py-2.5 rounded-xl text-sm font-medium disabled:opacity-50"
        >
          {arDepthLoading
            ? (language === 'my' ? 'စစ်ဆေးနေသည်…' : 'Checking…')
            : (language === 'my' ? 'ဖုန်း Support စစ်မည်' : 'Check Device Support')}
        </button>
        {arDepthResult && (
          <div className="rounded-xl bg-background border border-border p-3 text-xs space-y-1">
            <p className="font-semibold text-foreground">
              {arDepthResult.depthSupported
                ? (language === 'my' ? 'Depth API ထောက်ပံ့သည်' : 'Depth API supported')
                : (language === 'my' ? 'Depth API မထောက်ပံ့ / မစစ်နိုင်' : 'Depth API unsupported / unavailable')}
            </p>
            <p className="text-muted-foreground">Status: {arDepthResult.status}</p>
            {arDepthResult.availability && <p className="text-muted-foreground">ARCore: {arDepthResult.availability}</p>}
            {arDepthResult.message && <p className="text-destructive break-words">{arDepthResult.message}</p>}
          </div>
        )}
      </section>

      <p className="text-[10px] text-muted-foreground text-center px-4">{t.privacy}</p>
      <AppFooter />
    </div>
  );
}
