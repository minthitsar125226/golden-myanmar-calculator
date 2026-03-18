import { useState, useRef, useEffect } from 'react';
import { Send } from 'lucide-react';
import {
  normalizeWeight,
  toGrams,
  calculatePrice,
  formatWeight,
  formatMMK,
  fromGrams,
  emptyWeight,
  type GoldWeight,
} from '@/lib/goldUtils';

interface Message {
  id: number;
  role: 'user' | 'assistant';
  text: string;
}

function parseGoldQuery(input: string): string {
  const lower = input.toLowerCase();

  // Gram conversion
  const gramMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:gram|ဂရမ်|g\b)/);
  if (gramMatch) {
    const grams = parseFloat(gramMatch[1]);
    const w = fromGrams(grams);
    return `${grams} ဂရမ် = ${formatWeight(w)} ဖြစ်ပါတယ်။`;
  }

  // Weight to gram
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

  // Default responses
  if (lower.includes('hello') || lower.includes('မင်္ဂလာ')) {
    return 'မင်္ဂလာပါ! ကျွန်မသည် အမရာ ဖြစ်ပါတယ်။ ရွှေအလေးချိန်နှင့် ဈေးနှုန်းများ တွက်ချက်ရန် ကူညီပေးပါမယ်။';
  }

  return 'ရွှေအလေးချိန် သို့မဟုတ် ဂရမ် ထည့်ပေးပါ။ ဥပမာ - "2 ကျပ် 3 ပဲ" သို့မဟုတ် "30 ဂရမ်"';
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
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = () => {
    if (!input.trim()) return;
    const userMsg: Message = { id: Date.now(), role: 'user', text: input.trim() };
    const reply = parseGoldQuery(input.trim());
    const aiMsg: Message = { id: Date.now() + 1, role: 'assistant', text: reply };
    setMessages((prev) => [...prev, userMsg, aiMsg]);
    setInput('');
  };

  return (
    <div className="flex flex-col h-[calc(100vh-80px)]">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center text-primary font-bold text-sm">
          A
        </div>
        <div>
          <p className="text-sm font-semibold text-foreground">အမရာ AI</p>
          <p className="text-[10px] text-muted-foreground">ရွှေတွက်ချက်မှု လမ်းညွှန်</p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`max-w-[85%] ${msg.role === 'user' ? 'ml-auto' : 'mr-auto'}`}
          >
            <div
              className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-primary text-primary-foreground rounded-br-md'
                  : 'bg-card border-l-2 border-primary text-foreground rounded-bl-md'
              }`}
            >
              {msg.text}
            </div>
          </div>
        ))}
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
          />
          <button
            onClick={send}
            className="bg-primary text-primary-foreground p-3 rounded-xl hover:opacity-90 transition-opacity"
          >
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
