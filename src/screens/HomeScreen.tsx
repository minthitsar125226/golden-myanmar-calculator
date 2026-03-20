import { AppFooter } from '@/components/AppFooter';
import hintharLogo from '@/assets/hinthar-logo.png';

export function HomeScreen() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] px-6 text-center space-y-6">
      <div className="space-y-3">
        <img src={hintharLogo} alt="ဟင်္သါချိန်ခွင်" className="w-20 h-20 mx-auto drop-shadow-[0_0_12px_hsl(43_76%_52%/0.4)]" />
        <h1 className="text-3xl font-bold text-primary">
          ✨ မြန်မာ့ရွှေပန်းတိမ်သုံး
        </h1>
        <p className="text-sm text-muted-foreground">
          တိကျမှုသည် အဓိက — Precision is everything
        </p>
      </div>

      <div className="w-full max-w-sm rounded-xl overflow-hidden gold-glow">
        <video
          autoPlay
          loop
          muted
          playsInline
          className="w-full aspect-video object-cover"
          poster="https://images.unsplash.com/photo-1610375461246-83df859d849d?w=640&q=80"
        >
          <source
            src="https://cdn.pixabay.com/video/2020/07/30/45645-445279498_large.mp4"
            type="video/mp4"
          />
        </video>
      </div>

      <div className="grid grid-cols-3 gap-3 w-full max-w-sm">
        {[
          { label: '၁ ကျပ်', value: '16.606g' },
          { label: '၁ ကျပ်', value: '16 ပဲ' },
          { label: '၁ ပဲ', value: '8 ရွေး' },
        ].map((item) => (
          <div key={item.label + item.value} className="bg-card rounded-xl p-3 gold-ring text-center">
            <p className="text-xs text-muted-foreground">{item.label}</p>
            <p className="text-sm font-bold text-primary font-mono">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="bg-card rounded-xl p-4 gold-ring w-full max-w-sm">
        <p className="text-xs text-muted-foreground mb-2">⚠️ အသိပေးချက်</p>
        <p className="text-xs text-muted-foreground leading-relaxed">
          ဤ App ပါ တွက်ချက်မှုများသည် အတတ်နိုင်ဆုံး အမှန်ကန်ဆုံးဖြစ်အောင် ကြိုးစားထားပါသည်။
          အကယ်၍ အမှားအယွင်း တစ်စုံတစ်ရာ ရှိခဲ့ပါက အသုံးပြုသူ၏ တာဝန်သာ ဖြစ်ပါသည်။
        </p>
      </div>

      <AppFooter />
    </div>
  );
}
