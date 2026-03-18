import { Home, Sparkles, Calculator, CircleDot, Settings } from 'lucide-react';

const items = [
  { id: 'home' as const, icon: Home, label: 'ပင်မ' },
  { id: 'ai' as const, icon: Sparkles, label: 'အမရာ' },
  { id: 'calculator' as const, icon: Calculator, label: 'တွက်ချက်' },
  { id: 'sizing' as const, icon: CircleDot, label: 'အတိုင်းအတာ' },
  { id: 'settings' as const, icon: Settings, label: 'ဆက်တင်' },
];

export type TabId = (typeof items)[number]['id'];

interface Props {
  active: TabId;
  onChange: (id: TabId) => void;
}

export function BottomNav({ active, onChange }: Props) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-background/90 backdrop-blur-xl border-t border-border pb-safe pt-2 px-4 flex justify-around items-center z-50">
      {items.map(({ id, icon: Icon, label }) => {
        const isActive = active === id;
        return (
          <button
            key={id}
            onClick={() => onChange(id)}
            className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-lg transition-colors ${
              isActive ? 'text-primary' : 'text-muted-foreground'
            }`}
          >
            <Icon size={20} strokeWidth={isActive ? 2.5 : 1.5} />
            <span className="text-[10px] font-medium">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
