import { useState } from 'react';

interface Props { onMeasure: (diameterMm: number) => void; }

export function PhoneRingSizer({ onMeasure }: Props) {
  const [pixelsPerMm, setPixelsPerMm] = useState(3.78);
  const [diameterMm, setDiameterMm] = useState(17.3);
  const [calibrated, setCalibrated] = useState(false);
  const circlePx = diameterMm * pixelsPerMm;
  const updateDiameter = (value: number) => { setDiameterMm(value); onMeasure(value); };

  return (
    <section className="rounded-xl border border-primary/30 bg-card p-4 space-y-3">
      <div>
        <h2 className="font-semibold text-primary">ဖုန်းမျက်နှာပြင်ပေါ်တွင် ကွင်းနမူနာတိုင်းရန်</h2>
        <p className="mt-1 text-xs text-muted-foreground">လက်စွပ်ကို ဖုန်းမျက်နှာပြင်ပေါ် တင်ပြီး အတွင်းဝိုင်းနှင့် ကိုက်ညီအောင် ချိန်ညှိပါ။</p>
      </div>
      <div className="rounded-lg bg-muted/50 p-3 space-y-2">
        <p className="text-xs font-semibold">၁။ မျက်နှာပြင် Calibration</p>
        <p className="text-xs text-muted-foreground">အောက်ပါမျဉ်းကို ပေတံဖြင့်တိုင်းပါ။ ၁၀ mm အတိအကျဖြစ်အောင် Slider ကို ချိန်ပါ။</p>
        <div className="flex justify-center py-2">
          <div className="relative h-5 border-x-2 border-foreground" style={{ width: String(10 * pixelsPerMm) + 'px' }}>
            <div className="absolute left-0 right-0 top-2 border-t-2 border-foreground" />
          </div>
        </div>
        <div className="flex justify-between text-[11px] text-muted-foreground"><span>0 mm</span><span>10 mm Calibration line</span></div>
        <input aria-label="မျက်နှာပြင် Calibration" type="range" min="2" max="12" step="0.02"
          value={pixelsPerMm} onChange={event => { setPixelsPerMm(Number(event.target.value)); setCalibrated(false); }} className="w-full accent-primary" />
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs">{pixelsPerMm.toFixed(2)} px/mm</span>
          <button type="button" onClick={() => setCalibrated(true)} className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">Calibration ပြီးပါပြီ</button>
        </div>
        {calibrated && <p className="text-xs text-emerald-600">Calibration ကို အတည်ပြုပြီးပါပြီ။ ဒီဖုန်းမျက်နှာပြင်ပေါ်တွင်သာ အသုံးပြုပါ။</p>}
      </div>
      <div className="rounded-lg border border-dashed border-border p-3 space-y-2">
        <p className="text-xs font-semibold">၂။ လက်စွပ်အတွင်းဝိုင်းနှင့် ကိုက်ညီအောင် ချိန်ပါ</p>
        <p className="text-[11px] text-muted-foreground">လက်စွပ်၏ အတွင်းဘက်အစွန်းကို အောက်ပါစက်ဝိုင်းနှင့် တစ်ထပ်တည်းကျအောင် တင်ပြီး Slider ဖြင့် အရွယ်အစားချိန်ပါ။</p>
        <div className="flex min-h-[250px] items-center justify-center overflow-hidden rounded-lg bg-background py-3">
          <div className="flex shrink-0 items-center justify-center rounded-full border-[2px] border-primary"
            style={{ width: String(circlePx) + 'px', height: String(circlePx) + 'px', boxSizing: 'border-box' }}>
            <span className="whitespace-nowrap rounded bg-background/90 px-1 text-[10px] font-mono text-primary">{diameterMm.toFixed(2)} mm</span>
          </div>
        </div>
        <div className="flex justify-between text-xs"><span>အတွင်းအချင်း</span><strong className="font-mono">{diameterMm.toFixed(2)} mm</strong></div>
        <input aria-label="ကွင်းအတွင်းအချင်း ချိန်ညှိရန်" type="range" min="12" max="30" step="0.05" value={diameterMm}
          onChange={event => updateDiameter(Number(event.target.value))} className="w-full accent-primary" />
        <div className="flex justify-between text-[10px] text-muted-foreground"><span>12 mm</span><span>30 mm</span></div>
        <button type="button" disabled={!calibrated} onClick={() => onMeasure(diameterMm)}
          className="w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-40">ဒီအရွယ်အစားဖြင့် ကွင်းဆိုဒ်တွက်မည်</button>
      </div>
      <p className="text-[10px] text-muted-foreground">သတိပြုရန် — မျက်နှာပြင်ပေါ်တွင် သတ္တုကွင်းတင်ရာ၌ ဖုန်းမှန်ကို မခြစ်မိစေရန် screen protector သုံးပါ။ Calibration မှားခြင်း၊ ဖုန်း case/zoom/display scaling ပြောင်းခြင်းတို့ကြောင့် အရွယ်အစားလွဲနိုင်သည်။ အဖိုးတန်လက်စွပ်အတွက် ring mandrel ဖြင့် ထပ်မံအတည်ပြုပါ။</p>
    </section>
  );
}
