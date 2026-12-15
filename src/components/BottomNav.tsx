import { Home, Calculator, Scale, Settings, TrendingUp, BarChart3, Ruler } from 'lucide-react';

const items = [
  { id: 'home' as const, icon: Home, label: 'ပင်မ' },
  { id: 'calculator' as const, icon: Calculator, label: 'ရွှေတွက်' },
  { id: 'market' as const, icon: TrendingUp, label: 'ရွှေဈေး' },
  { id: 'finance' as const, icon: BarChart3, label: 'ဈေးကွက်' },
  { id: 'gram' as const, icon: Scale, label: 'ဂရမ်' },
  { id: 'sizing' as const, icon: Ruler, label: 'အတိုင်းအတာ' },
  { id: 'settings' as const, icon: Settings, label: 'ဆက်တင်' },
];

export type TabId = (typeof items)[number]['id'];

interface Props {
  active: TabId;
  onChange: (id: TabId) => void;
}

export function BottomNav({ active, onChange }: Props) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur-xl border-t border-primary/20 pb-safe pt-2 px-1 flex justify-around items-center z-50">
      {items.map(({ id, icon: Icon, label }) => {
        const isActive = active === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-current={isActive ? 'page' : undefined}
            className={`flex flex-col items-center gap-0.5 py-1 px-2 rounded-lg transition-all ${
              isActive
                ? 'text-primary drop-shadow-[0_0_8px_hsl(43_76%_52%/0.5)]'
                : 'text-muted-foreground'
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
