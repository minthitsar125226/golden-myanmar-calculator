import { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { RingDetection } from '@/lib/ringDetection';
import { Settings, Eye, EyeOff, Check, ExternalLink, Sun, Moon, Globe } from 'lucide-react';
import { AppFooter } from '@/components/AppFooter';

const API_KEY_STORAGE_KEY = 'gemini_api_key';
const THEME_STORAGE_KEY = 'app_theme';
const LANG_STORAGE_KEY = 'app_language';

export function getGeminiApiKey(): string | null {
  return localStorage.getItem(API_KEY_STORAGE_KEY);
}

export function getAppTheme(): 'dark' | 'light' {
  return (localStorage.getItem(THEME_STORAGE_KEY) as 'dark' | 'light') || 'dark';
}

export function getAppLanguage(): 'my' | 'en' {
  return (localStorage.getItem(LANG_STORAGE_KEY) as 'my' | 'en') || 'my';
}

export function SettingsScreen() {
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [saved, setSaved] = useState(false);
  const [hasExisting, setHasExisting] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(getAppTheme());
  const [language, setLanguage] = useState<'my' | 'en'>(getAppLanguage());
  const [ringStatus, setRingStatus] = useState<{ modelInstalled: boolean; modelBytes: number; loaded: boolean } | null>(null);
  const [ringBusy, setRingBusy] = useState(false);
  const [ringMessage, setRingMessage] = useState('');
  const isAndroid = Capacitor.getPlatform() === 'android';

  useEffect(() => {
    const stored = localStorage.getItem(API_KEY_STORAGE_KEY);
    if (stored) {
      setApiKey(stored);
      setHasExisting(true);
    }
  }, []);

  useEffect(() => {
    if (!isAndroid) return;
    let active = true;
    RingDetection.getStatus().then((status) => { if (active) setRingStatus(status); })
      .catch(() => { if (active) setRingMessage('AI model status ကို မဖတ်နိုင်ပါ။'); });
    return () => { active = false; };
  }, [isAndroid]);

  const handleInstallRingModel = async () => {
    setRingBusy(true); setRingMessage('');
    try {
      await RingDetection.chooseAndInstallModel();
      setRingStatus(await RingDetection.getStatus());
      setRingMessage('Model ဖိုင်ကို စစ်ဆေးပြီး ထည့်သွင်းပြီးပါပြီ။');
    } catch (error) {
      setRingMessage(error instanceof Error ? error.message : 'Model ထည့်သွင်းမှု မအောင်မြင်ပါ။');
    } finally { setRingBusy(false); }
  };

  const handleLoadRingModel = async () => {
    setRingBusy(true); setRingMessage('');
    try {
      await RingDetection.loadModel();
      setRingStatus(await RingDetection.getStatus());
      setRingMessage('AI model ကို စတင်အသုံးပြုနိုင်ပါပြီ။');
    } catch (error) {
      setRingMessage(error instanceof Error ? error.message : 'Model ကို load မလုပ်နိုင်ပါ။');
    } finally { setRingBusy(false); }
  };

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

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    localStorage.setItem(THEME_STORAGE_KEY, next);
    // For now just store preference - full theme switching would need CSS variable changes
  };

  const toggleLanguage = () => {
    const next = language === 'my' ? 'en' : 'my';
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
    appearance: language === 'my' ? 'အသွင်အပြင်' : 'Appearance',
    darkMode: language === 'my' ? 'အမှောင်မုဒ်' : 'Dark Mode',
    lightMode: language === 'my' ? 'အလင်းမုဒ်' : 'Light Mode',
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

      {/* Appearance Toggle */}
      <div className="bg-card rounded-2xl p-4 border border-border space-y-3">
        <h2 className="text-sm font-semibold text-foreground">{t.appearance}</h2>
        <button
          onClick={toggleTheme}
          className="w-full flex items-center justify-between py-3 px-4 bg-input rounded-xl"
        >
          <div className="flex items-center gap-3">
            {theme === 'dark' ? <Moon size={18} className="text-primary" /> : <Sun size={18} className="text-primary" />}
            <span className="text-sm text-foreground">{theme === 'dark' ? t.darkMode : t.lightMode}</span>
          </div>
          <div className={`w-10 h-6 rounded-full transition-colors relative ${theme === 'dark' ? 'bg-primary' : 'bg-muted'}`}>
            <div className={`absolute top-1 w-4 h-4 rounded-full bg-primary-foreground transition-transform ${theme === 'dark' ? 'left-5' : 'left-1'}`} />
          </div>
        </button>
      </div>

      {/* Language Switcher */}
      <div className="bg-card rounded-2xl p-4 border border-border space-y-3">
        <h2 className="text-sm font-semibold text-foreground">{t.lang}</h2>
        <div className="flex gap-2">
          {[
            { id: 'my' as const, label: 'မြန်မာ', flag: '🇲🇲' },
            { id: 'en' as const, label: 'English', flag: '🇬🇧' },
          ].map((l) => (
            <button
              key={l.id}
              onClick={() => { setLanguage(l.id); localStorage.setItem(LANG_STORAGE_KEY, l.id); }}
              className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-medium transition-all ${
                language === l.id
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-input text-muted-foreground gold-ring'
              }`}
            >
              <span>{l.flag}</span> {l.label}
            </button>
          ))}
        </div>
      </div>

      {/* Native Ring AI Model */}
      <div className="bg-card rounded-2xl p-5 space-y-3 border border-border">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-foreground">AI လက်စွပ်ရှာဖွေမှု</h2>
          <p className="text-xs text-muted-foreground">Android ပေါ်တွင် Ring Detection model ကို စက်တွင်းသိမ်းပြီး offline inference အတွက် ပြင်ဆင်ပါ။</p>
        </div>
        {isAndroid ? (
          <>
            <div className="text-xs text-muted-foreground">
              Model: {ringStatus?.modelInstalled ? 'ထည့်သွင်းပြီး' : 'မထည့်သွင်းရသေး'}
              {ringStatus?.modelInstalled ? ` · ${(ringStatus.modelBytes / (1024 * 1024)).toFixed(1)} MB` : ''}
              {ringStatus?.loaded ? ' · အသင့်ဖြစ်နေပြီ' : ''}
            </div>
            <button onClick={handleInstallRingModel} disabled={ringBusy} className="w-full bg-primary text-primary-foreground py-2.5 rounded-xl text-sm font-medium disabled:opacity-50">
              {ringBusy ? 'လုပ်ဆောင်နေသည်…' : 'TFLite Model ဖိုင်ရွေးပြီး ထည့်သွင်းမည်'}
            </button>
            <button onClick={handleLoadRingModel} disabled={ringBusy || !ringStatus?.modelInstalled} className="w-full bg-input text-foreground py-2.5 rounded-xl text-sm font-medium disabled:opacity-50">
              Model ကို Load လုပ်မည်
            </button>
            <p className="text-[11px] text-muted-foreground">ZIP ကို အရင်ဖြည်ပြီး rfdetr-small_gs_patched_fp16.tflite ဖိုင်ကို ရွေးပါ။</p>
            {ringMessage && <p role="status" className="text-xs text-muted-foreground">{ringMessage}</p>}
          </>
        ) : (
          <p className="text-xs text-muted-foreground">Native Ring AI model ကို Android APK မှတစ်ဆင့်သာ ထည့်သွင်းအသုံးပြုနိုင်ပါသည်။</p>
        )}
      </div>

      {/* API Key */}
      <div className="bg-card rounded-2xl p-5 space-y-4 border border-border">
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
            className="w-full bg-background rounded-xl px-4 py-3 pr-12 text-sm text-foreground border border-border outline-none focus:ring-2 focus:ring-primary/50 font-mono"
          />
          <button
            onClick={() => setShowKey(!showKey)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
          >
            {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>

        <div className="flex gap-2">
          <button
            onClick={handleSave}
            className="flex-1 bg-primary text-primary-foreground py-2.5 rounded-xl text-sm font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
          >
            {saved ? <Check size={16} /> : null}
            {saved ? t.saved : t.save}
          </button>
          {hasExisting && (
            <button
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
      </div>

      <div className="bg-card rounded-2xl p-5 space-y-3 border border-border">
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
      </div>

      <p className="text-[10px] text-muted-foreground text-center px-4">{t.privacy}</p>

      <AppFooter />
    </div>
  );
}
