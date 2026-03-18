import { useState, useRef, useEffect } from 'react';
import { Send, Loader2 } from 'lucide-react';
import {
  normalizeWeight,
  toGrams,
  formatWeight,
  fromGramsOld,
  type GoldWeight,
} from '@/lib/goldUtils';
import { getGeminiApiKey } from '@/screens/SettingsScreen';

interface Message {
  id: number;
  role: 'user' | 'assistant';
  text: string;
}

const SYSTEM_PROMPT = `You are အမရာ (Amara), a friendly Burmese gold calculation assistant. You help users with:
- Converting between Burmese gold units (Kyat, Pae, Yway, Point) and grams
- Gold pricing calculations
- General gold knowledge

Key conversions:
- 1 Kyat = 16 Pae = 128 Yway = 1280 Points
- 1 Kyat = 16.606 grams

Always respond in Burmese (Myanmar language). Be concise and helpful.`;

function parseGoldQueryLocally(input: string): string | null {
  const lower = input.toLowerCase();

  const gramMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:gram|ဂရမ်|g\b)/);
  if (gramMatch) {
    const grams = parseFloat(gramMatch[1]);
    const w = fromGramsOld(grams);
    return `${grams} ဂရမ် = ${formatWeight(w)} ဖြစ်ပါတယ်။`;
  }

  const kMatch = lower.match(/(\d+)\s*(?:kyat|ကျပ်|k\b)/);
  const pMatch = lower.match(/(\d+)\s*(?:pae|ပဲ|p\b)/);
  if (kMatch || pMatch) {
    const w: GoldWeight = {
      kyat: kMatch ? parseInt(kMatch[1]) : 0,
      pae: pMatch ? parseInt(pMatch[1]) : 0,
      yway: 0,
      point: 0,
    };
    const normalized = normalizeWeight(w);
    const grams = toGrams(normalized);
    return `${formatWeight(normalized)} = ${grams.toFixed(3)} ဂရမ် ဖြစ်ပါတယ်။`;
  }

  return null;
}

async function callGemini(
  messages: Message[],
  apiKey: string,
  onChunk: (text: string) => void
): Promise<void> {
  const geminiMessages = messages.map((m) => ({
    role: m.role === 'user' ? 'user' : 'model',
    parts: [{ text: m.text }],
  }));

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/model:"gemini-1.5-flash-preview-0514",:streamGenerateContent?alt=sse&key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: geminiMessages,
      }),
    }
  );

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${err}`);
  }

  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let newlineIdx: number;
    while ((newlineIdx = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, newlineIdx).trim();
      buffer = buffer.slice(newlineIdx + 1);

      if (!line.startsWith('data: ')) continue;
      const jsonStr = line.slice(6);
      if (jsonStr === '[DONE]') return;

      try {
        const parsed = JSON.parse(jsonStr);
        const text = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) onChunk(text);
      } catch {
        // partial JSON, skip
      }
    }
  }
}

export function AmaraAIScreen() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 0,
      role: 'assistant',
      text: 'မင်္ဂလာပါ! ကျွန်မသည် အမရာ ဖြစ်ပါတယ်။ ရွှေအလေးချိန် တွက်ချက်ရန် ကူညီပေးပါမယ်။\n\nဥပမာ - "2 ကျပ် 3 ပဲ" သို့မဟုတ် "30 ဂရမ်" ဟု ရိုက်ထည့်ပါ။',
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = async () => {
    const text = input.trim();
    if (!text || isLoading) return;

    const userMsg: Message = { id: Date.now(), role: 'user', text };
    setInput('');

    const apiKey = getGeminiApiKey();

    // Try local parsing first for simple conversions
    const localResult = parseGoldQueryLocally(text);
    if (localResult && !apiKey) {
      const aiMsg: Message = { id: Date.now() + 1, role: 'assistant', text: localResult };
      setMessages((prev) => [...prev, userMsg, aiMsg]);
      return;
    }

    // If no API key, use local parsing or show hint
    if (!apiKey) {
      const fallback = localResult || 'API Key မရှိသေးပါ။ ⚙️ ဆက်တင် တွင် Google Gemini API Key ထည့်သွင်းပါ။\n\nAPI Key မပါဘဲ ရွှေအလေးချိန် တွက်ချက်မှုများကိုသာ ကူညီပေးနိုင်ပါတယ်။';
      const aiMsg: Message = { id: Date.now() + 1, role: 'assistant', text: fallback };
      setMessages((prev) => [...prev, userMsg, aiMsg]);
      return;
    }

    // Stream from Gemini
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    let assistantText = '';
    const assistantId = Date.now() + 1;

    try {
      await callGemini([...messages, userMsg], apiKey, (chunk) => {
        assistantText += chunk;
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last?.role === 'assistant' && last.id === assistantId) {
            return prev.map((m) => (m.id === assistantId ? { ...m, text: assistantText } : m));
          }
          return [...prev, { id: assistantId, role: 'assistant', text: assistantText }];
        });
      });
    } catch (err) {
      const errorText = err instanceof Error ? err.message : 'တစ်ခုခု မှားယွင်းနေပါတယ်။';
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (last?.id === assistantId) {
          return prev.map((m) => (m.id === assistantId ? { ...m, text: `❌ ${errorText}` } : m));
        }
        return [...prev, { id: assistantId, role: 'assistant', text: `❌ ${errorText}` }];
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-80px)]">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center text-primary font-bold text-sm">
          A
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold text-foreground">အမရာ AI</p>
          <p className="text-[10px] text-muted-foreground">ရွှေတွက်ချက်မှု လမ်းညွှန်</p>
        </div>
        {getGeminiApiKey() && (
          <span className="text-[10px] text-emerald-500 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
            Gemini
          </span>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`max-w-[85%] ${msg.role === 'user' ? 'ml-auto' : 'mr-auto'}`}
          >
            <div
              className={`rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-primary text-primary-foreground rounded-br-md'
                  : 'bg-card border-l-2 border-primary text-foreground rounded-bl-md'
              }`}
            >
              {msg.text}
            </div>
          </div>
        ))}
        {isLoading && messages[messages.length - 1]?.role === 'user' && (
          <div className="mr-auto">
            <div className="bg-card border-l-2 border-primary rounded-2xl rounded-bl-md px-4 py-3">
              <Loader2 size={16} className="animate-spin text-primary" />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="px-4 py-3 border-t border-border">
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send()}
            placeholder="ရွှေအလေးချိန် မေးမြန်းရန်..."
            className="flex-1 bg-card gold-ring rounded-xl px-4 py-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/50"
            disabled={isLoading}
          />
          <button
            onClick={send}
            disabled={isLoading}
            className="bg-primary text-primary-foreground p-3 rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
