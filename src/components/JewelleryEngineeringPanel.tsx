import { useMemo, useState } from 'react';
import {
  calculateRingStripLength,
  calculateStripMass,
} from '@/lib/jewelleryEngineering';

function NumericField({
  label,
  value,
  onChange,
  step = '0.01',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  step?: string;
}) {
  return (
    <label className="block min-w-0 space-y-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <input
        type="number"
        min="0"
        step={step}
        inputMode="decimal"
        value={value}
        onChange={event => onChange(event.target.value)}
        className="w-full rounded-lg bg-muted p-3 font-mono text-sm outline-none focus:ring-1 focus:ring-primary"
      />
    </label>
  );
}

function positiveOrNull(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function nonNegativeOrZero(value: string): number | null {
  if (!value.trim()) return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export function JewelleryEngineeringPanel() {
  const [innerDiameter, setInnerDiameter] = useState('17.3');
  const [ringThickness, setRingThickness] = useState('1');
  const [jointAllowance, setJointAllowance] = useState('0');
  const [processAllowance, setProcessAllowance] = useState('0');
  const [stripWidth, setStripWidth] = useState('3');
  const [density, setDensity] = useState('');

  const ringLength = useMemo(() => {
    const diameter = positiveOrNull(innerDiameter);
    const thickness = positiveOrNull(ringThickness);
    const joint = nonNegativeOrZero(jointAllowance);
    const process = nonNegativeOrZero(processAllowance);
    if (diameter === null || thickness === null || joint === null || process === null) return null;
    return calculateRingStripLength({
      innerDiameterMm: diameter,
      thicknessMm: thickness,
      jointAllowanceMm: joint,
      processAllowanceMm: process,
    });
  }, [innerDiameter, ringThickness, jointAllowance, processAllowance]);

  const mass = useMemo(() => {
    const length = ringLength;
    const width = positiveOrNull(stripWidth);
    const thickness = positiveOrNull(ringThickness);
    const materialDensity = positiveOrNull(density);
    if (length === null || width === null || thickness === null || materialDensity === null) return null;
    return calculateStripMass({
      lengthMm: length,
      widthMm: width,
      thicknessMm: thickness,
      densityGPerCm3: materialDensity,
    });
  }, [ringLength, stripWidth, ringThickness, density]);

  return (
    <section className="rounded-xl border border-primary/20 bg-card p-4 space-y-4">
      <div>
        <h2 className="text-base font-bold text-primary">ရွှေထည် အင်ဂျင်နီယာတွက်ချက်မှု</h2>
        <p className="mt-1 text-xs text-muted-foreground">လက်စွပ်ကွင်းဖြတ်အရှည်နှင့် သတ္တုပြားအလေးချိန် ခန့်မှန်းရန်</p>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold">၁။ လက်စွပ်ကွင်းဖြတ်အရှည်</h3>
        <div className="grid grid-cols-2 gap-3">
          <NumericField label="အတွင်းအချင်း (mm)" value={innerDiameter} onChange={setInnerDiameter} />
          <NumericField label="သတ္တုပြားအထူ (mm)" value={ringThickness} onChange={setRingThickness} />
          <NumericField label="ဆက်ကြောင်း allowance (mm)" value={jointAllowance} onChange={setJointAllowance} />
          <NumericField label="လုပ်ငန်းစဉ် allowance (mm)" value={processAllowance} onChange={setProcessAllowance} />
        </div>
        <div className="rounded-lg bg-primary/10 p-3">
          <p className="text-xs text-muted-foreground">ခန့်မှန်းကွင်းဖြတ်အရှည်</p>
          <p className="font-mono text-2xl font-bold text-primary">
            {ringLength === null ? '—' : `${ringLength.toFixed(3)} mm`}
          </p>
          <p className="text-[10px] text-muted-foreground">π × (အတွင်းအချင်း + ပြားအထူ) + ထည့်သွင်းထားသော allowance များ</p>
        </div>
      </div>

      <div className="border-t border-border pt-4 space-y-3">
        <h3 className="text-sm font-semibold">၂။ ဖြတ်မည့်ပြား၏ အလေးချိန်</h3>
        <div className="grid grid-cols-2 gap-3">
          <NumericField label="ပြားအကျယ် (mm)" value={stripWidth} onChange={setStripWidth} />
          <NumericField label="သတ္တု Density (g/cm³)" value={density} onChange={setDensity} step="0.001" />
        </div>
        <div className="rounded-lg bg-muted/50 p-3">
          <p className="text-xs text-muted-foreground">သီအိုရီအရ သတ္တုထုထည်</p>
          <p className="font-mono text-lg font-semibold">{mass ? `${mass.volumeCm3.toFixed(4)} cm³` : 'Density ထည့်ပါ'}</p>
          <p className="mt-2 text-xs text-muted-foreground">သီအိုရီအရ သတ္တုအလေးချိန်</p>
          <p className="font-mono text-2xl font-bold text-primary">{mass ? `${mass.massGrams.toFixed(4)} g` : '—'}</p>
        </div>
      </div>

      <p className="text-[10px] leading-relaxed text-muted-foreground">
        သတိပြုရန် — Density ကို အသုံးပြုမည့် သတ္တုစပ်၏ အမှန်တကယ်တန်ဖိုးဖြင့် ထည့်ပါ။ တွက်ချက်မှုသည် ဂျီဩမေတြီအခြေခံ သီအိုရီခန့်မှန်းချက်သာဖြစ်ပြီး
        အရည်ကျိုဆုံးရှုံးမှု၊ solder၊ အချောသတ်ခြင်းနှင့် workshop-specific shrinkage များကို အလိုအလျောက် မထည့်တွက်ပါ။
        လုပ်ငန်းသုံးမီ အလုပ်ရုံ၏ တကယ့်နမူနာဖြင့် စစ်ဆေးအတည်ပြုပါ။
      </p>
    </section>
  );
}
