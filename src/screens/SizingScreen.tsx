import { useMemo, useState } from 'react';
import { JewelleryEngineeringPanel } from '@/components/JewelleryEngineeringPanel';
import { PhoneRingSizer } from '@/components/PhoneRingSizer';
import {
  formatLength,
  lengthToNanometres,
  myanmarRulerToNanometres,
  nanometresToMyanmarRuler,
  type MyanmarRulerLength,
} from '@/lib/measurementUnits';

type MeasureMode = 'ring' | 'bangle';
type InputSystem = 'metric' | 'imperial' | 'myanmar';
type MeasureKind = 'diameter' | 'circumference';

const RING_SIZES = [
  { size: 3, mm: 14.0 }, { size: 4, mm: 14.8 }, { size: 5, mm: 15.7 },
  { size: 6, mm: 16.5 }, { size: 7, mm: 17.3 }, { size: 8, mm: 18.1 },
  { size: 9, mm: 19.0 }, { size: 10, mm: 19.8 }, { size: 11, mm: 20.6 },
  { size: 12, mm: 21.4 }, { size: 13, mm: 22.2 },
] as const;

// Myanmar jewellery retailers publish Asian numeric sizes, but local charts vary.
// This chart uses a Myanmar retailer's published circumference table (mm).
const MYANMAR_ASIAN_SIZES = [
  { size: 4, circumferenceMm: 44.2 }, { size: 5, circumferenceMm: 44.8 },
  { size: 6, circumferenceMm: 46.1 }, { size: 7, circumferenceMm: 46.8 },
  { size: 8, circumferenceMm: 48.0 }, { size: 9, circumferenceMm: 49.3 },
  { size: 10, circumferenceMm: 50.6 }, { size: 11, circumferenceMm: 51.9 },
  { size: 12, circumferenceMm: 52.5 }, { size: 13, circumferenceMm: 53.1 },
  { size: 14, circumferenceMm: 54.4 }, { size: 15, circumferenceMm: 55.7 },
  { size: 16, circumferenceMm: 57.0 }, { size: 17, circumferenceMm: 58.3 },
  { size: 18, circumferenceMm: 59.5 }, { size: 19, circumferenceMm: 60.8 },
  { size: 20, circumferenceMm: 62.1 }, { size: 21, circumferenceMm: 62.7 },
  { size: 22, circumferenceMm: 63.4 }, { size: 23, circumferenceMm: 64.6 },
  { size: 24, circumferenceMm: 65.9 }, { size: 25, circumferenceMm: 67.2 },
  { size: 26, circumferenceMm: 68.5 },
] as const;

const initialRuler: MyanmarRulerLength = { feet: 0, inches: 0, pae: 0, pyar: 0 };

function parsePositive(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function roundedNanometres(value: number): bigint {
  if (!Number.isFinite(value) || value < 0) throw new RangeError('Length must be non-negative');
  return BigInt(Math.round(value));
}

function closestRingSize(diameterMm: number) {
  return RING_SIZES.reduce((best, current) =>
    Math.abs(current.mm - diameterMm) < Math.abs(best.mm - diameterMm) ? current : best
  );
}

function closestMyanmarSize(circumferenceMm: number) {
  return MYANMAR_ASIAN_SIZES.reduce((best, current) =>
    Math.abs(current.circumferenceMm - circumferenceMm) < Math.abs(best.circumferenceMm - circumferenceMm) ? current : best
  );
}

export function SizingScreen() {
  const [mode, setMode] = useState<MeasureMode>('ring');
  const [system, setSystem] = useState<InputSystem>('metric');
  const [kind, setKind] = useState<MeasureKind>('diameter');
  const [metricValue, setMetricValue] = useState('17.3');
  const [imperialValue, setImperialValue] = useState('0.6811');
  const [ruler, setRuler] = useState<MyanmarRulerLength>(initialRuler);

  const inputNanometres = useMemo(() => {
    if (system === 'myanmar') {
      const hasValue = ruler.feet + ruler.inches + ruler.pae + ruler.pyar > 0;
      return hasValue ? myanmarRulerToNanometres(ruler) : null;
    }
    const value = parsePositive(system === 'metric' ? metricValue : imperialValue);
    if (value === null) return null;
    return lengthToNanometres(String(value), system === 'metric' ? 'mm' : 'in');
  }, [system, metricValue, imperialValue, ruler]);

  const result = useMemo(() => {
    if (inputNanometres === null) return null;
    const diameterNm = kind === 'diameter'
      ? inputNanometres
      : roundedNanometres(Number(inputNanometres) / Math.PI);
    const circumferenceNm = kind === 'circumference'
      ? inputNanometres
      : roundedNanometres(Number(inputNanometres) * Math.PI);
    const diameterMm = Number(formatLength(diameterNm, 'mm', 6));
    const circumferenceMm = Number(formatLength(circumferenceNm, 'mm', 6));
    if (!(diameterMm > 0) || !Number.isFinite(diameterMm)) return null;
    return {
      diameterNm,
      circumferenceNm,
      diameterMm,
      circumferenceMm,
      ringSize: closestRingSize(diameterMm),
      myanmarSize: closestMyanmarSize(circumferenceMm),
      rulerDiameter: nanometresToMyanmarRuler(diameterNm).ruler,
      rulerCircumference: nanometresToMyanmarRuler(circumferenceNm).ruler,
      isoSize: Math.round(circumferenceMm),
    };
  }, [inputNanometres, kind]);

  const circleSize = result
    ? Math.max(72, Math.min((mode === 'ring' ? result.diameterMm : result.diameterMm) * 10, 250))
    : 0;

  const changeMode = (nextMode: MeasureMode) => {
    setMode(nextMode);
    setKind('diameter');
    if (nextMode === 'bangle') {
      setMetricValue('60');
      setImperialValue('2.3622');
    } else {
      setMetricValue('17.3');
      setImperialValue('0.6811');
    }
  };

  const updateRuler = (field: keyof MyanmarRulerLength, value: string) => {
    const parsed = value === '' ? 0 : Number(value);
    if (Number.isInteger(parsed) && parsed >= 0) setRuler(current => ({ ...current, [field]: parsed }));
  };

  return (
    <div className="px-4 pt-4 pb-28 space-y-5">
      <div>
        <h1 className="text-xl font-bold text-primary">လက်စွပ် / လက်ကောက် တိုင်းတာရန်</h1>
        <p className="text-xs text-muted-foreground mt-1">မြန်မာ့ပေတံ၊ Metric နှင့် Imperial စနစ်များ</p>
      </div>

      <div className="flex gap-1 rounded-xl bg-card p-1">
        {(['ring', 'bangle'] as const).map(value => (
          <button key={value} type="button" onClick={() => changeMode(value)}
            aria-pressed={mode === value}
            className={`flex-1 rounded-lg py-2 text-sm ${mode === value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>
            {value === 'ring' ? 'လက်စွပ်' : 'လက်ကောက်'}
          </button>
        ))}
      </div>

      <section className="rounded-xl border border-border bg-card p-4 space-y-3">
        <p className="text-sm font-semibold">တိုင်းတာမှုစနစ်</p>
        <div className="grid grid-cols-3 gap-2">
          {([
            ['myanmar', 'မြန်မာပေတံ'],
            ['metric', 'Metric (mm)'],
            ['imperial', 'Imperial (in)'],
          ] as const).map(([value, label]) => (
            <button key={value} type="button" onClick={() => setSystem(value)}
              aria-pressed={system === value}
              className={`rounded-lg border px-2 py-2 text-xs ${system === value ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground'}`}>
              {label}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <button type="button" onClick={() => setKind('diameter')} aria-pressed={kind === 'diameter'}
            className={`flex-1 rounded-lg py-2 text-xs ${kind === 'diameter' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
            အတွင်းအချင်း (Diameter)
          </button>
          <button type="button" onClick={() => setKind('circumference')} aria-pressed={kind === 'circumference'}
            className={`flex-1 rounded-lg py-2 text-xs ${kind === 'circumference' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
            ပတ်လည်အရှည် (Circumference)
          </button>
        </div>

        {system === 'metric' && (
          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">{kind === 'diameter' ? 'အတွင်းအချင်း' : 'ပတ်လည်အရှည်'} (mm)</span>
            <input type="number" min="0" step="0.01" inputMode="decimal" value={metricValue}
              onChange={event => setMetricValue(event.target.value)}
              className="w-full rounded-lg bg-muted p-3 font-mono outline-none focus:ring-1 focus:ring-primary" />
          </label>
        )}

        {system === 'imperial' && (
          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">{kind === 'diameter' ? 'အတွင်းအချင်း' : 'ပတ်လည်အရှည်'} (inch)</span>
            <input type="number" min="0" step="0.0001" inputMode="decimal" value={imperialValue}
              onChange={event => setImperialValue(event.target.value)}
              className="w-full rounded-lg bg-muted p-3 font-mono outline-none focus:ring-1 focus:ring-primary" />
          </label>
        )}

        {system === 'myanmar' && (
          <div className="grid grid-cols-2 gap-2">
            {([
              ['feet', 'ပေ'], ['inches', 'လက်မ'], ['pae', 'ပဲ'], ['pyar', 'ပြား'],
            ] as const).map(([field, label]) => (
              <label key={field} className="space-y-1">
                <span className="text-xs text-muted-foreground">{label}</span>
                <input type="number" min="0" step="1" inputMode="numeric"
                  value={ruler[field] === 0 ? '' : ruler[field]}
                  onChange={event => updateRuler(field, event.target.value)}
                  placeholder="0"
                  className="w-full rounded-lg bg-muted p-3 font-mono outline-none focus:ring-1 focus:ring-primary" />
              </label>
            ))}
            <p className="col-span-2 text-[11px] text-muted-foreground">၁ လက်မ = ၁၆ ပဲ၊ ၁ ပဲ = ၄ ပြား။ ဤနေရာရှိ ပဲ/ပြားသည် အလျားယူနစ်ဖြစ်သည်။</p>
          </div>
        )}
      </section>

      {result ? (
        <>
          <section className="rounded-xl border border-primary/20 bg-card p-4 space-y-3">
            <div className="flex items-center justify-center py-2">
              <div className="relative flex items-center justify-center rounded-full border-2 border-primary/80"
                style={{ width: circleSize, height: circleSize, boxShadow: '0 0 24px hsl(46 65% 52% / 0.12)' }}>
                <div className="text-center">
                  <p className="font-mono text-xl font-bold text-primary">{result.diameterMm.toFixed(2)} mm</p>
                  <p className="text-[10px] text-muted-foreground">အတွင်းအချင်း</p>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-muted/40 p-3">
                <p className="text-[10px] text-muted-foreground">အတွင်းအချင်း</p>
                <p className="font-mono font-semibold">{result.diameterMm.toFixed(3)} mm</p>
                <p className="text-[10px] text-muted-foreground">{formatLength(result.diameterNm, 'in', 4)} in</p>
              </div>
              <div className="rounded-lg bg-muted/40 p-3">
                <p className="text-[10px] text-muted-foreground">ပတ်လည်အရှည်</p>
                <p className="font-mono font-semibold">{result.circumferenceMm.toFixed(3)} mm</p>
                <p className="text-[10px] text-muted-foreground">{formatLength(result.circumferenceNm, 'in', 4)} in</p>
              </div>
            </div>
            <div className="rounded-lg bg-muted/40 p-3 space-y-2">
              <p className="text-xs font-semibold text-primary">အတိုင်းအတာအားလုံး</p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <p>အချင်း (cm) <strong className="block font-mono">{formatLength(result.diameterNm, 'cm', 4)} cm</strong></p>
                <p>အချင်း (inch) <strong className="block font-mono">{formatLength(result.diameterNm, 'in', 4)} in</strong></p>
                <p>ပတ်လည် (cm) <strong className="block font-mono">{formatLength(result.circumferenceNm, 'cm', 4)} cm</strong></p>
                <p>ပတ်လည် (inch) <strong className="block font-mono">{formatLength(result.circumferenceNm, 'in', 4)} in</strong></p>
              </div>
              <div className="border-t border-border pt-2 text-xs">
                <p className="font-semibold">မြန်မာ့ပေတံဖြင့် အတွင်းအချင်း</p>
                <p className="font-mono">{result.rulerDiameter.inches} လက်မ {result.rulerDiameter.pae} ပဲ {result.rulerDiameter.pyar} ပြား</p>
                <p className="mt-1 font-semibold">မြန်မာ့ပေတံဖြင့် ပတ်လည်အရှည်</p>
                <p className="font-mono">{result.rulerCircumference.inches} လက်မ {result.rulerCircumference.pae} ပဲ {result.rulerCircumference.pyar} ပြား</p>
              </div>
            </div>
            {mode === 'ring' ? (
              <div className="rounded-lg bg-primary/10 p-3">
                <p className="text-xs text-muted-foreground">US Size / မြန်မာဈေးကွက်သုံး Asian Size</p>
                <p className="text-2xl font-bold text-primary">US {result.ringSize.size}</p>\n                <p className="text-lg font-bold text-foreground">Asian / မြန်မာသုံး {result.myanmarSize.size}</p>
                <p className="mt-1 text-sm font-semibold text-foreground">ISO 8653: {result.isoSize} mm</p>
                <p className="text-[10px] text-muted-foreground">ISO အရွယ်အစားသည် အတွင်းပတ်လည်အရှည် (mm) ကို အခြေခံသည်။ US ဇယားပါ အချင်း {result.ringSize.mm.toFixed(1)} mm နှင့် Asian ဇယားပါ ပတ်လည် {result.myanmarSize.circumferenceMm.toFixed(1)} mm တို့သည် အနီးစပ်ဆုံး size များသာဖြစ်သည်။</p>
              </div>
            ) : (
              <div className="rounded-lg bg-primary/10 p-3">
                <p className="text-xs text-muted-foreground">လက်ကောက်အတွင်းအချင်း</p>
                <p className="text-lg font-bold text-primary">{result.diameterMm.toFixed(3)} mm</p>
                <p className="text-[10px] text-muted-foreground">လက်ကောက်အရွယ်အစားကို လက်ကောက်ဝတ်အတိုင်းအတာနှင့် ဝတ်ဆင်ရလွယ်ကူမှုအလိုက် ထပ်မံစစ်ဆေးပါ။</p>
              </div>
            )}
          </section>
          {mode === 'ring' && (
            <>
            <section className="rounded-xl bg-card p-4">
              <p className="mb-3 text-xs font-semibold text-primary">US Size ဇယား — ရွေးချယ်ရန်</p>
              <div className="grid grid-cols-2 gap-1">
                {RING_SIZES.map(item => (
                  <button key={item.size} type="button" onClick={() => { setMetricValue(item.mm.toFixed(2)); setSystem('metric'); setKind('diameter'); }} className={`flex justify-between rounded-lg px-3 py-1.5 text-xs font-mono ${result.ringSize.size === item.size ? 'bg-primary/15 text-primary' : 'text-muted-foreground'}`}>
                    <span>US {item.size}</span><span>{item.mm.toFixed(1)} mm</span>
                  </button>
                ))}
              </div>
            </section>
            <section className="rounded-xl bg-card p-4">
              <p className="mb-2 text-xs font-semibold text-primary">မြန်မာဈေးကွက်သုံး Asian Size ဇယား — ရွေးချယ်ရန်</p>
              <p className="mb-3 text-[10px] text-muted-foreground">ဆိုင်အလိုက် size chart ကွာနိုင်သည်။ ရွေးချယ်ပါက သက်ဆိုင်ရာပတ်လည်အရှည်မှ အချင်းကို ပြန်တွက်ပေးမည်။</p>
              <div className="grid grid-cols-2 gap-1">
                {MYANMAR_ASIAN_SIZES.map(item => <button key={item.size} type="button"
                  onClick={() => { setMetricValue((item.circumferenceMm / Math.PI).toFixed(3)); setSystem('metric'); setKind('diameter'); }}
                  className={`flex justify-between rounded-lg px-3 py-1.5 text-xs font-mono ${result.myanmarSize.size === item.size ? 'bg-primary/15 text-primary' : 'text-muted-foreground'}`}>
                  <span>Asian {item.size}</span><span>{item.circumferenceMm.toFixed(1)} mm</span>
                </button>)}
              </div>
            </section>
            </>
          )}
        </>
      ) : (
        <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">တိုင်းတာမှုတန်ဖိုး ထည့်သွင်းပါ။ သုညထက်ကြီးသော တန်ဖိုးလိုအပ်ပါသည်။</p>
      )}
      {mode === 'ring' && <PhoneRingSizer onMeasure={value => { setMetricValue(value.toFixed(2)); setSystem('metric'); setKind('diameter'); }} />}
      <p className="text-[11px] text-muted-foreground">မှတ်ချက် — ဤတွက်ချက်မှုသည် အတွင်းအချင်းနှင့် ပတ်လည်အရှည်၏ ဂျီဩမေတြီပြောင်းလဲမှုကို အသုံးပြုထားသည်။ လက်စွပ်/လက်ကောက် fitting အတွက် အမှန်တကယ်ပစ္စည်းဖြင့် စမ်းသပ်တိုင်းတာရန် လိုအပ်နိုင်သည်။</p>
      <JewelleryEngineeringPanel />
    </div>
  );
}
