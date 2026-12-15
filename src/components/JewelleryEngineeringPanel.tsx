import { useMemo, useState } from 'react';
import { AlloyProcessPanel } from '@/components/AlloyProcessPanel';
import { formatMassWithMyanmar, type GramStandard } from '@/lib/goldUtils';
import {
  calculateHollowTubeMass,
  calculateRingStripLength,
  calculateStripMass,
  calculateWireMass,
} from '@/lib/jewelleryEngineering';

type MaterialShape = 'sheet' | 'wire' | 'hollow';

function NumericField({
  label, value, onChange, step = '0.01',
}: {
  label: string; value: string; onChange: (value: string) => void; step?: string;
}) {
  return (
    <label className="block min-w-0 space-y-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <input type="number" min="0" step={step} inputMode="decimal" value={value}
        onChange={event => onChange(event.target.value)}
        className="w-full rounded-lg bg-muted p-3 font-mono text-sm outline-none focus:ring-1 focus:ring-primary" />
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
function FormulaNote({ title, formula, steps }: { title: string; formula: string; steps: string[] }) {
  return (
    <details className="rounded-lg border border-border bg-muted/30 p-3">
      <summary className="cursor-pointer text-xs font-semibold text-primary">{title} — တွက်ချက်နည်းကြည့်ရန်</summary>
      <p className="mt-3 rounded bg-background p-2 font-mono text-xs break-words">{formula}</p>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-[11px] leading-relaxed text-muted-foreground">
        {steps.map((step, index) => <li key={index}>{step}</li>)}
      </ol>
    </details>
  );
}

export function JewelleryEngineeringPanel() {
  const [innerDiameter, setInnerDiameter] = useState('17.3');
  const [ringThickness, setRingThickness] = useState('1');
  const [jointAllowance, setJointAllowance] = useState('0');
  const [processAllowance, setProcessAllowance] = useState('0');

  const [shape, setShape] = useState<MaterialShape>('sheet');
  const [density, setDensity] = useState('');
  const [gramStandard, setGramStandard] = useState<GramStandard>('old');
  const [sheetLength, setSheetLength] = useState('100');
  const [sheetWidth, setSheetWidth] = useState('3');
  const [sheetThickness, setSheetThickness] = useState('1');
  const [wireDiameter, setWireDiameter] = useState('1');
  const [wireLength, setWireLength] = useState('100');
  const [tubeOuterDiameter, setTubeOuterDiameter] = useState('4');
  const [tubeInnerDiameter, setTubeInnerDiameter] = useState('2');
  const [tubeLength, setTubeLength] = useState('100');

  const ringLength = useMemo(() => {
    const diameter = positiveOrNull(innerDiameter);
    const thickness = positiveOrNull(ringThickness);
    const joint = nonNegativeOrZero(jointAllowance);
    const process = nonNegativeOrZero(processAllowance);
    if (diameter === null || thickness === null || joint === null || process === null) return null;
    return calculateRingStripLength({
      innerDiameterMm: diameter, thicknessMm: thickness,
      jointAllowanceMm: joint, processAllowanceMm: process,
    });
  }, [innerDiameter, ringThickness, jointAllowance, processAllowance]);

  const material = useMemo(() => {
    const rho = positiveOrNull(density);
    if (rho === null) return null;
    if (shape === 'sheet') {
      const length = positiveOrNull(sheetLength);
      const width = positiveOrNull(sheetWidth);
      const thickness = positiveOrNull(sheetThickness);
      if (length === null || width === null || thickness === null) return null;
      const result = calculateStripMass({ lengthMm: length, widthMm: width, thicknessMm: thickness, densityGPerCm3: rho });
      return {
        ...result,
        formula: 'V = L × W × T ÷ 1000',
        steps: [
          `ထုထည် = ${length} × ${width} × ${thickness} ÷ 1000 = ${result.volumeCm3.toFixed(5)} cm³`,
          `အလေးချိန် = ${result.volumeCm3.toFixed(5)} × ${rho} = ${result.massGrams.toFixed(5)} g`,
        ],
      };
    }
    if (shape === 'wire') {
      const diameter = positiveOrNull(wireDiameter);
      const length = positiveOrNull(wireLength);
      if (diameter === null || length === null) return null;
      const result = calculateWireMass({ diameterMm: diameter, lengthMm: length, densityGPerCm3: rho });
      const area = Math.PI * diameter ** 2 / 4;
      return {
        ...result,
        formula: 'V = (π × d² ÷ 4) × L ÷ 1000',
        steps: [
          `ဖြတ်ပိုင်းဧရိယာ = π × ${diameter}² ÷ 4 = ${area.toFixed(5)} mm²`,
          `ထုထည် = ${area.toFixed(5)} × ${length} ÷ 1000 = ${result.volumeCm3.toFixed(5)} cm³`,
          `အလေးချိန် = ${result.volumeCm3.toFixed(5)} × ${rho} = ${result.massGrams.toFixed(5)} g`,
        ],
      };
    }
    const outer = positiveOrNull(tubeOuterDiameter);
    const inner = positiveOrNull(tubeInnerDiameter);
    const length = positiveOrNull(tubeLength);
    if (outer === null || inner === null || length === null || inner >= outer) return null;
    const result = calculateHollowTubeMass({
      outerDiameterMm: outer, innerDiameterMm: inner, lengthMm: length, densityGPerCm3: rho,
    });
    const area = Math.PI * (outer ** 2 - inner ** 2) / 4;
    return {
      ...result,
      formula: 'V = [π × (D² − d²) ÷ 4] × L ÷ 1000',
      steps: [
        `ဖြတ်ပိုင်းဧရိယာ = π × (${outer}² − ${inner}²) ÷ 4 = ${area.toFixed(5)} mm²`,
        `ထုထည် = ${area.toFixed(5)} × ${length} ÷ 1000 = ${result.volumeCm3.toFixed(5)} cm³`,
        `အလေးချိန် = ${result.volumeCm3.toFixed(5)} × ${rho} = ${result.massGrams.toFixed(5)} g`,
      ],
    };
  }, [
    shape, density, sheetLength, sheetWidth, sheetThickness,
    wireDiameter, wireLength, tubeOuterDiameter, tubeInnerDiameter, tubeLength,
  ]);

  return (
    <section className="rounded-xl border border-primary/20 bg-card p-4 space-y-4">
      <div>
        <h2 className="text-base font-bold text-primary">ရွှေထည် အင်ဂျင်နီယာတွက်ချက်မှု</h2>
        <p className="mt-1 text-xs text-muted-foreground">အရွယ်အစား၊ သတ္တုထုထည်နှင့် သီအိုရီအလေးချိန်ကို အဆင့်လိုက်တွက်ချက်ပါ။</p>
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
          <p className="font-mono text-2xl font-bold text-primary">{ringLength === null ? '—' : `${ringLength.toFixed(3)} mm`}</p>
        </div>
        <FormulaNote title="လက်စွပ်ကွင်းတွက်ချက်ပုံ"
          formula="L = π × (အတွင်းအချင်း + ပြားအထူ) + allowance"
          steps={[
            'ပြားကို ကွေးလိုက်သောအခါ အတွင်းမျက်နှာပြင်နှင့် အပြင်မျက်နှာပြင်ကြားရှိ အလယ်မျဉ်း (neutral axis) ကို အခြေခံသည်။',
            'Neutral-axis အချင်းကို အတွင်းအချင်း + ပြားအထူ ဟု ခန့်မှန်းသည်။',
            'အချင်း × π ဖြင့် အခြေခံပတ်လည်အရှည်ရပြီး ဆက်ကြောင်းနှင့် လုပ်ငန်းစဉ် allowance ကို ထပ်ပေါင်းသည်။',
            'ဥပမာ — အတွင်းအချင်း 17.3 mm၊ အထူ 1 mm ဖြစ်လျှင် allowance မပါမီ π × 18.3 = 57.491 mm ခန့် ဖြစ်သည်။',
          ]} />
      </div>

      <div className="border-t border-border pt-4 space-y-3">
        <h3 className="text-sm font-semibold">၂။ သတ္တုပစ္စည်း အလေးချိန်တွက်ရန်</h3>
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
          {([
            ['sheet', 'ရွှေပြား'],
            ['wire', 'ဝါယာကြိုး'],
            ['hollow', 'အခေါင်းထည်'],
          ] as const).map(([value, label]) => (
            <button key={value} type="button" onClick={() => setShape(value)} aria-pressed={shape === value}
              className={`rounded-md px-1 py-2 text-xs ${shape === value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>
              {label}
            </button>
          ))}
        </div>

        {shape === 'sheet' && (
          <div className="grid grid-cols-2 gap-3">
            <NumericField label="အလျား (mm)" value={sheetLength} onChange={setSheetLength} />
            <NumericField label="အနံ (mm)" value={sheetWidth} onChange={setSheetWidth} />
            <NumericField label="အထူ (mm)" value={sheetThickness} onChange={setSheetThickness} />
          </div>
        )}
        {shape === 'wire' && (
          <div className="grid grid-cols-2 gap-3">
            <NumericField label="ဝါယာအချင်း (mm)" value={wireDiameter} onChange={setWireDiameter} />
            <NumericField label="ဝါယာအရှည် (mm)" value={wireLength} onChange={setWireLength} />
          </div>
        )}
        {shape === 'hollow' && (
          <div className="grid grid-cols-2 gap-3">
            <NumericField label="အပြင်အချင်း D (mm)" value={tubeOuterDiameter} onChange={setTubeOuterDiameter} />
            <NumericField label="အတွင်းအချင်း d (mm)" value={tubeInnerDiameter} onChange={setTubeInnerDiameter} />
            <NumericField label="အရှည် (mm)" value={tubeLength} onChange={setTubeLength} />
            {positiveOrNull(tubeInnerDiameter) !== null && positiveOrNull(tubeOuterDiameter) !== null &&
              Number(tubeInnerDiameter) >= Number(tubeOuterDiameter) && (
                <p className="col-span-2 text-xs text-destructive">အတွင်းအချင်းသည် အပြင်အချင်းထက် ငယ်ရပါမည်။</p>
              )}
          </div>
        )}

        <NumericField label="သတ္တု Density (g/cm³) — အလုပ်ရုံတန်ဖိုးထည့်ပါ" value={density} onChange={setDensity} step="0.001" />
        <label className="block space-y-1 text-xs"><span className="text-muted-foreground">ရလဒ်ပြသရန် ကျပ်သားဂရမ်စံ</span><select value={gramStandard} onChange={e=>setGramStandard(e.target.value as GramStandard)} className="w-full rounded-lg bg-muted p-3"><option value="old">16.606 g / ကျပ်</option><option value="new">16.329 g / ကျပ်</option></select></label>

        <div className="rounded-lg bg-muted/50 p-3">
          <p className="text-xs text-muted-foreground">သီအိုရီအရ သတ္တုထုထည်</p>
          <p className="font-mono text-lg font-semibold">{material ? `${material.volumeCm3.toFixed(5)} cm³` : 'တန်ဖိုးများနှင့် Density ထည့်ပါ'}</p>
          <p className="mt-2 text-xs text-muted-foreground">သီအိုရီအရ သတ္တုအလေးချိန်</p>
          <p className="font-mono text-2xl font-bold text-primary">{material ? formatMassWithMyanmar(material.massGrams, gramStandard) : '—'}</p>
        </div>
        {material && (
          <FormulaNote title="အလေးချိန် အဆင့်လိုက်တွက်ချက်ပုံ"
            formula={material.formula}
            steps={[
              ...material.steps,
              'mm³ မှ cm³ သို့ပြောင်းရာတွင် 1000 ဖြင့် စားသည်။ ထို့နောက် ထုထည် × Density ဖြင့် ဂရမ်ရသည်။',
            ]} />
        )}
        {shape === 'sheet' && (
          <p className="text-[11px] leading-relaxed text-muted-foreground">ရွှေပြားကို ထောင့်မှန်စတုဂံပုံစံဟု ယူဆထားသည်။ အကွေး၊ အပေါက်၊ ပုံဖော်ထားသော မျက်နှာပြင်များရှိပါက အမှန်တကယ်ထုထည် ကွာနိုင်သည်။</p>
        )}
        {shape === 'wire' && (
          <p className="text-[11px] leading-relaxed text-muted-foreground">ဝါယာကြိုးကို အချင်းတစ်လျှောက် တူညီသော အပြည့်စက်ဝိုင်းဖြတ်ပိုင်းရှိသည့် ပုံစံဟု ယူဆထားသည်။</p>
        )}
        {shape === 'hollow' && (
          <p className="text-[11px] leading-relaxed text-muted-foreground">အခေါင်းထည်ကို အထူတစ်လျှောက် တူညီပြီး အတွင်း/အပြင်မျက်နှာပြင် စက်ဝိုင်းပုံရှိသော ပိုက်ပုံစံဟု ယူဆထားသည်။ အဆုံးပိတ်၊ အဖုံး၊ solder နှင့် အတွင်းအထောက်အကူများ မပါဝင်ပါ။</p>
        )}
      </div>

      <AlloyProcessPanel />

      <p className="text-[10px] leading-relaxed text-muted-foreground">
        သတိပြုရန် — Density ကို အသုံးပြုမည့် သတ္တုစပ်၏ အမှန်တကယ်တန်ဖိုးဖြင့် ထည့်ပါ။ ရွှေသန့်စင်မှုအဆင့်တူသော်လည်း alloy ဖွဲ့စည်းမှုကြောင့် Density ကွာနိုင်သည်။
        ဤရလဒ်များသည် ဂျီဩမေတြီအခြေခံ သီအိုရီခန့်မှန်းချက်များသာဖြစ်ပြီး အရည်ကျိုဆုံးရှုံးမှု၊ solder၊ အချောသတ်ခြင်း၊ ပုံဖော်မှုနှင့် အလုပ်ရုံအလိုက် allowance များကို အလိုအလျောက် မထည့်တွက်ပါ။
      </p>
    </section>
  );
}
