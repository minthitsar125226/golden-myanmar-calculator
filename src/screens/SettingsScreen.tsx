import { useState, useEffect } from 'react';
import { Settings, Eye, EyeOff, Check, ExternalLink } from 'lucide-react';

const API_KEY_STORAGE_KEY = 'gemini_api_key';

export function getGeminiApiKey(): string | null {
  return localStorage.getItem(API_KEY_STORAGE_KEY);
}

export function SettingsScreen() {
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [saved, setSaved] = useState(false);
  const [hasExisting, setHasExisting] = useState(false);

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

  return (
    <div className="px-4 py-6 space-y-6 h-[calc(100vh-80px)] overflow-y-auto">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
          <Settings size={20} className="text-primary" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-foreground">ဆက်တင်များ</h1>
          <p className="text-xs text-muted-foreground">API Key စီမံခန့်ခွဲမှု</p>
        </div>
      </div>

      {/* API Key Section */}
      <div className="bg-card rounded-2xl p-5 space-y-4 border border-border">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-foreground">Google Gemini API Key</h2>
          <p className="text-xs text-muted-foreground">
            အမရာ AI လမ်းညွှန်အတွက် Gemini API Key ထည့်သွင်းပါ။
          </p>
        </div>

        {/* Input */}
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

        {/* Buttons */}
        <div className="flex gap-2">
          <button
            onClick={handleSave}
            className="flex-1 bg-primary text-primary-foreground py-2.5 rounded-xl text-sm font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
          >
            {saved ? <Check size={16} /> : null}
            {saved ? 'သိမ်းဆည်းပြီး' : 'သိမ်းဆည်းမည်'}
          </button>
          {hasExisting && (
            <button
              onClick={handleClear}
              className="px-4 py-2.5 rounded-xl text-sm text-destructive border border-destructive/30 hover:bg-destructive/10 transition-colors"
            >
              ဖျက်မည်
            </button>
          )}
        </div>

        {/* Status */}
        {hasExisting && (
          <div className="flex items-center gap-2 text-xs text-emerald-500">
            <div className="w-2 h-2 rounded-full bg-emerald-500" />
            API Key ချိတ်ဆက်ထားပြီး
          </div>
        )}
      </div>

      {/* Help */}
      <div className="bg-card rounded-2xl p-5 space-y-3 border border-border">
        <h2 className="text-sm font-semibold text-foreground">API Key ရယူနည်း</h2>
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
          Google AI Studio သို့ သွားမည် <ExternalLink size={12} />
        </a>
      </div>

      {/* Note */}
      <p className="text-[10px] text-muted-foreground text-center px-4">
        သင့် API Key ကို ဤစက်ပေါ်တွင်သာ သိမ်းဆည်းထားပြီး မည်သည့်နေရာသို့မျှ မပို့ပါ။
      </p>
    </div>
  );
}
