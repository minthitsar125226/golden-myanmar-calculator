import { AppFooter } from '@/components/AppFooter';
import { useAppTheme } from '@/components/AppThemeProvider';
import hintharLogo from '@/assets/hinthar-logo.png';
import { ArrowDownRight, Gem, Scale, ShieldCheck, Sparkles } from 'lucide-react';

const measures = [
  { label: '၁ ကျပ်သား', value: '16.606g', icon: Scale },
  { label: '၁ ကျပ်သား', value: '16 ပဲ', icon: Gem },
  { label: '၁ ပဲ', value: '8 ရွေး', icon: Sparkles },
];

export function HomeScreen() {
  const { theme } = useAppTheme();
  const isMinimal = theme === 'minimal-light';
  const isMidnight = theme === 'midnight-blue';
  const isEmerald = theme === 'emerald-luxury';
  const isClassic = theme === 'classic-myanmar';

  return (
    <main className={`home-screen min-h-screen px-4 pb-28 pt-6 ${isMinimal ? 'home-minimal' : ''} ${isMidnight ? 'home-midnight' : ''} ${isEmerald ? 'home-emerald' : ''} ${isClassic ? 'home-classic' : ''}`}>
      <section className={`home-hero relative mx-auto flex w-full max-w-lg flex-col items-center text-center ${isMinimal ? 'gap-4 rounded-2xl bg-card p-5' : isMidnight ? 'gap-5 rounded-[2rem] border border-primary/30 bg-card p-6 shadow-2xl' : isEmerald ? 'gap-5 rounded-[2rem] border border-primary/30 bg-card p-6' : isClassic ? 'gap-4 border-y-4 border-double border-primary/50 px-4 py-7' : 'gap-5 rounded-2xl border border-primary/25 bg-card p-5 gold-glow'}`}>
        <div className={`home-brand flex flex-col items-center ${isMinimal ? 'gap-2' : 'gap-3'}`}>
          <div className={`home-logo-wrap flex items-center justify-center ${isMidnight ? 'rounded-3xl border border-primary/40 bg-primary/10 p-4' : isEmerald ? 'rounded-full border-2 border-primary/40 bg-primary/10 p-4' : isClassic ? 'border-4 border-double border-primary/50 p-3' : 'rounded-2xl bg-primary/10 p-3'}`}>
            <img src={hintharLogo} alt="ဟင်္သါချိန်ခွင်" className={`h-16 w-16 object-contain ${isMidnight ? 'drop-shadow-[0_0_18px_hsl(215_80%_65%/0.45)]' : 'drop-shadow-[0_0_12px_hsl(43_76%_52%/0.35)]'}`} />
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-muted-foreground">Myanmar Goldsmith Studio</p>
            <h1 className={`mt-2 text-2xl font-bold text-primary ${isClassic ? 'tracking-wider' : ''}`}>မြန်မာ့ရွှေပန်းတိမ်သုံး</h1>
            <p className="mt-1 text-xs text-muted-foreground">တိကျမှုသည် အဓိက — Precision is everything</p>
          </div>
        </div>

        <div className={`home-video-frame w-full overflow-hidden ${isMinimal ? 'rounded-xl' : isMidnight ? 'rounded-2xl border border-primary/30 shadow-[0_0_30px_hsl(215_70%_40%/0.2)]' : isEmerald ? 'rounded-[1.75rem] border-2 border-primary/30' : isClassic ? 'rounded-sm border-4 border-double border-primary/50 p-1' : 'rounded-xl gold-glow'}`}>
          <video autoPlay loop muted playsInline poster="https://images.unsplash.com/photo-1610375461246-83df859d849d?w=640&q=80" className="aspect-video w-full object-cover">
            <source src="https://cdn.pixabay.com/video/2020/07/30/45645-445279498_large.mp4" type="video/mp4" />
          </video>
        </div>

        <div className={`home-measures grid w-full grid-cols-3 gap-2 ${isMinimal ? 'text-left' : 'text-center'}`}>
          {measures.map(({ label, value, icon: Icon }) => (
            <div key={label + value} className={`home-measure-card min-w-0 bg-background/50 p-3 ${isMinimal ? 'rounded-lg border border-border' : isMidnight ? 'rounded-2xl border border-primary/20 bg-primary/5' : isEmerald ? 'rounded-2xl border border-primary/25' : isClassic ? 'rounded-sm border-2 border-double border-primary/35' : 'rounded-xl border border-primary/20'}`}>
              <Icon size={16} className="mx-auto mb-2 text-primary" />
              <p className="text-[10px] text-muted-foreground">{label}</p>
              <p className="mt-1 break-words text-sm font-bold text-primary">{value}</p>
            </div>
          ))}
        </div>

        <div className={`home-motto flex w-full items-center gap-3 p-3 text-left ${isMinimal ? 'rounded-lg bg-secondary' : isMidnight ? 'rounded-2xl border border-primary/20 bg-primary/5' : isEmerald ? 'rounded-2xl bg-primary/10' : isClassic ? 'border-y-2 border-double border-primary/40' : 'rounded-xl bg-primary/5'}`}>
          <ShieldCheck className="shrink-0 text-primary" size={22} />
          <div><p className="text-xs font-semibold text-primary">အလုပ်ရုံသုံး တိကျသောတွက်ချက်မှု</p><p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">ရွှေရည်၊ အလေးချိန်၊ ဈေးနှုန်းနှင့် ထုတ်လုပ်မှုလုပ်ငန်းစဉ်များကို တစ်နေရာတည်းတွင် စီမံနိုင်ပါသည်။</p></div>
          <ArrowDownRight className="ml-auto shrink-0 text-primary/60" size={18} />
        </div>
      </section>

      <section className="home-notice mx-auto mt-4 w-full max-w-lg rounded-xl border border-border bg-card p-4">
        <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-primary"><Sparkles size={14}/> အသိပေးချက်</p>
        <p className="text-xs leading-relaxed text-muted-foreground">ဤ App ပါ တွက်ချက်မှုများသည် အတတ်နိုင်ဆုံး အမှန်ကန်ဆုံးဖြစ်အောင် ကြိုးစားထားပါသည်။ အရေးကြီးသော အရောင်းအဝယ်မပြုမီ ရလဒ်များကို ပြန်လည်စစ်ဆေးပါ။</p>
      </section>
      <div className="mx-auto mt-5 max-w-lg"><AppFooter /></div>
    </main>
  );
}
