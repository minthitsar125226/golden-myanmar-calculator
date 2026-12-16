import { Home, Calculator, Scale, Settings, TrendingUp, BarChart3, Ruler, Hammer } from 'lucide-react';
import { useAppTheme } from '@/components/AppThemeProvider';

const items = [
  { id: 'home' as const, icon: Home, label: 'ပင်မ' },
  { id: 'calculator' as const, icon: Calculator, label: 'ရွှေတွက်' },
  { id: 'market' as const, icon: TrendingUp, label: 'ရွှေဈေး' },
  { id: 'finance' as const, icon: BarChart3, label: 'ဈေးကွက်' },
  { id: 'gram' as const, icon: Scale, label: 'ဂရမ်' },
  { id: 'sizing' as const, icon: Ruler, label: 'အတိုင်းအတာ' },
  { id: 'workshop' as const, icon: Hammer, label: 'အလုပ်ရုံ' },
  { id: 'settings' as const, icon: Settings, label: 'ဆက်တင်' },
];

export type TabId = (typeof items)[number]['id'];
interface Props { active: TabId; onChange: (id: TabId) => void; }

export function BottomNav({ active, onChange }: Props) {
  const { theme } = useAppTheme();
  const navShape = theme === 'minimal-light'
    ? 'bottom-2 left-3 right-3 rounded-2xl border border-border bg-card shadow-lg'
    : theme === 'midnight-blue'
      ? 'bottom-3 left-3 right-3 rounded-[1.75rem] border border-primary/30 bg-card/95 shadow-[0_12px_36px_hsl(220_70%_3%/0.55)]'
      : theme === 'emerald-luxury'
        ? 'bottom-2 left-2 right-2 rounded-[1.5rem] border-2 border-primary/30 bg-card shadow-[0_12px_34px_hsl(165_65%_3%/0.45)]'
        : theme === 'classic-myanmar'
          ? 'bottom-0 left-0 right-0 border-t-4 border-double border-primary/50 bg-background'
          : 'bottom-0 left-0 right-0 border-t border-primary/30 bg-background/95 shadow-[0_-8px_28px_hsl(0_0%_0%/0.25)]';

  return <nav aria-label="Main navigation" className={`fixed z-50 flex items-center justify-around px-1 pb-safe pt-2 backdrop-blur-xl ${navShape}`}>
    {items.map(({ id, icon: Icon, label }) => {
      const isActive = active === id;
      const activeShape = theme === 'minimal-light'
        ? 'rounded-xl bg-secondary text-primary'
        : theme === 'midnight-blue'
          ? 'rounded-2xl bg-primary/10 text-primary shadow-[inset_0_0_0_1px_hsl(var(--primary)/0.25)]'
          : theme === 'emerald-luxury'
            ? 'rounded-2xl bg-primary/10 text-primary'
            : theme === 'classic-myanmar'
              ? 'rounded-sm border-b-2 border-primary text-primary'
              : 'rounded-lg text-primary drop-shadow-[0_0_8px_hsl(43_76%_52%/0.5)]';
      return <button key={id} type="button" onClick={() => onChange(id)} aria-current={isActive ? 'page' : undefined}
        className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-0.5 py-2 transition-all ${isActive ? activeShape : 'text-muted-foreground'}`}>
        <Icon size={theme === 'minimal-light' ? 19 : 21} strokeWidth={isActive ? 2.5 : 1.5}/>
        <span className="whitespace-nowrap text-[9px] font-medium">{label}</span>
        {isActive && theme === 'emerald-luxury' && <span className="h-1 w-4 rounded-full bg-primary" />}
      </button>;
    })}
  </nav>;
}
