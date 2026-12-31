import { useMemo, useState } from 'react';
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

// Myanmar MM Size chart published by U Hton Goldsmith & Jewellery.
const MYANMAR_RING_SIZES = [
  { size: 1, diameterMm: 13.05, circumferenceMm: 40.84 },
  { size: 2, diameterMm: 13.37, circumferenceMm: 42.13 },
  { size: 3, diameterMm: 13.69, circumferenceMm: 43.45 },
  { size: 4, diameterMm: 14.01, circumferenceMm: 44.14 },
  { size: 5, diameterMm: 14.32, circumferenceMm: 45.11 },
  { size: 6, diameterMm: 14.64, circumferenceMm: 46.02 },
  { size: 7, diameterMm: 14.96, circumferenceMm: 46.68 },
  { size: 8, diameterMm: 15.28, circumferenceMm: 48.00 },
  { size: 9, diameterMm: 15.60, circumferenceMm: 49.32 },
  { size: 10, diameterMm: 15.92, circumferenceMm: 50.58 },
  { size: 11, diameterMm: 16.23, circumferenceMm: 51.21 },
  { size: 12, diameterMm: 16.55, circumferenceMm: 52.50 },
  { size: 13, diameterMm: 16.87, circumferenceMm: 53.16 },
  { size: 14, diameterMm: 17.19, circumferenceMm: 54.51 },
  { size: 15, diameterMm: 17.56, circumferenceMm: 55.76 },
  { size: 16, diameterMm: 17.83, circumferenceMm: 56.45 },
  { size: 17, diameterMm: 18.14, circumferenceMm: 57.15 },
  { size: 18, diameterMm: 18.46, circumferenceMm: 58.21 },
  { size: 19, diameterMm: 18.78, circumferenceMm: 59.06 },
  { size: 20, diameterMm: 19.10, circumferenceMm: 60.00 },
  { size: 21, diameterMm: 19.42, circumferenceMm: 61.29 },
  { size: 22, diameterMm: 19.74, circumferenceMm: 62.33 },
  { size: 23, diameterMm: 20.05, circumferenceMm: 63.46 },
  { size: 24, diameterMm: 20.37, circumferenceMm: 64.21 },
  { size: 25, diameterMm: 20.69, circumferenceMm: 65.22 },
  { size: 26, diameterMm: 21.01, circumferenceMm: 66.22 },
  { size: 27, diameterMm: 21.33, circumferenceMm: 67.51 },
  { size: 28, diameterMm: 21.65, circumferenceMm: 68.14 },
  { size: 29, diameterMm: 21.96, circumferenceMm: 69.43 },
  { size: 30, diameterMm: 22.28, circumferenceMm: 70.15 },
  { size: 31, diameterMm: 22.60, circumferenceMm: 71.00 },
  { size: 32, diameterMm: 22.92, circumferenceMm: 72.00 },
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

function closestMyanmarSize(diameterMm: number) {
  return MYANMAR_RING_SIZES.reduce((best, current) =>
    Math.abs(current.diameterMm - diameterMm) < Math.abs(best.diameterMm - diameterMm) ? current : best
  );
}

export function SizingScreen() {
  const [mode, setMode] = useState<MeasureMode>('ring');
  const [system, setSystem] = useState<InputSystem>('metric');
  const [kind, setKind] = useState<MeasureKind>('diameter');
  // Shared value converted whenever the selected unit changes.
  const [inputValue, setInputValue] = useState('17.3');
  const [ruler, setRuler] = useState<MyanmarRulerLength>(initialRuler);

  const inputNanometres = useMemo(() => {
    if (system === 'myanmar') {
      const hasValue = ruler.feet + ruler.inches + ruler.pae + ruler.pyar > 0;
      return hasValue ? myanmarRulerToNanometres(ruler) : null;
    }
    const value = parsePositive(inputValue);
    if (value === null) return null;
    return lengthToNanometres(inputValue, system === 'metric' ? 'mm' : 'in');
  }, [system, inputValue, ruler]);

  const changeSystem = (nextSystem: InputSystem) => {
    if (nextSystem === system) return;
    const currentNm = system === 'myanmar'
      ? (ruler.feet + ruler.inches + ruler.pae + ruler.pyar > 0 ? myanmarRulerToNanometres(ruler) : null)
      : (parsePositive(inputValue) ? lengthToNanometres(inputValue, system === 'metric' ? 'mm' : 'in') : null);
    if (nextSystem === 'myanmar') {
      setRuler(currentNm === null ? initialRuler : nanometresToMyanmarRuler(currentNm).ruler);
    } else if (currentNm !== null) {
      setInputValue(formatLength(currentNm, nextSystem === 'metric' ? 'mm' : 'in', nextSystem === 'metric' ? 6 : 8));
    } else {
      setInputValue('');
    }
    setSystem(nextSystem);
  };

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
      myanmarSize: closestMyanmarSize(diameterMm),
      usInRange: diameterMm >= RING_SIZES[0].mm && diameterMm <= RING_SIZES[RING_SIZES.length - 1].mm,
      myanmarInRange: diameterMm >= MYANMAR_RING_SIZES[0].diameterMm && diameterMm <= MYANMAR_RING_SIZES[MYANMAR_RING_SIZES.length - 1].diameterMm,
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
      setSystem('metric');
      setInputValue('60');
      setRuler(initialRuler);
    } else {
      setSystem('metric');
      setInputValue('17.3');
      setRuler(initialRuler);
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
        <p className="text-xs text-muted-foreground mt-1">အတိုင်းအတာကို ကိုယ်တိုင်ထည့်သွင်းပြီး လက်စွပ်နှင့် လက်ကောက် size တွက်ချက်ခြင်း</p>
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
            <button key={value} type="button" onClick={() => changeSystem(value)}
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
            <input type="number" min="0" step="0.01" inputMode="decimal" value={inputValue}
              onChange={event => setInputValue(event.target.value)}
              className="w-full rounded-lg bg-muted p-3 font-mono outline-none focus:ring-1 focus:ring-primary" />
          </label>
        )}

        {system === 'imperial' && (
          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">{kind === 'diameter' ? 'အတွင်းအချင်း' : 'ပတ်လည်အရှည်'} (inch)</span>
            <input type="number" min="0" step="0.0001" inputMode="decimal" value={inputValue}
              onChange={event => setInputValue(event.target.value)}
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
                <p className="text-xs text-muted-foreground">US Size / မြန်မာ MM Size</p>
                <p className="text-2xl font-bold text-primary">US {result.ringSize.size}</p>
                <p className="text-lg font-bold text-foreground">မြန်မာ MM Size {result.myanmarSize.size}</p>
                <p className="mt-1 text-sm font-semibold text-foreground">ISO 8653: {result.isoSize} mm</p>
                {(!result.usInRange || !result.myanmarInRange) && <p role="alert" className="mt-2 text-xs font-semibold text-amber-700">ထည့်သွင်းထားသော အချင်းသည် size ဇယားအတိုင်းအတာပြင်ပတွင် ရှိနေပါသည်။ ပြထားသော size သည် အနီးဆုံးဇယားတန်ဖိုးသာဖြစ်ပြီး fitting အတွက် ထပ်မံစစ်ဆေးပါ။</p>}
                <p className="text-[10px] text-muted-foreground">ISO အရွယ်အစားသည် အတွင်းပတ်လည်အရှည် (mm) ကို အခြေခံသည်။ US ဇယားပါ အချင်း {result.ringSize.mm.toFixed(1)} mm နှင့် မြန်မာ MM ဇယားပါ ပတ်လည် {result.myanmarSize.circumferenceMm.toFixed(2)} mm တို့သည် အနီးစပ်ဆုံး size များသာဖြစ်သည်။</p>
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
            <details className="rounded-xl bg-card p-4">
              <summary className="cursor-pointer text-xs font-semibold text-primary">Ring Size ဇယားများ — လိုအပ်မှ ဖွင့်ရန်</summary>
              <div className="mt-3 space-y-3">
            <section className="rounded-xl bg-card p-4">
              <p className="mb-3 text-xs font-semibold text-primary">US Size ဇယား — ရွေးချယ်ရန်</p>
              <div className="grid grid-cols-2 gap-1">
                {RING_SIZES.map(item => (
                  <button key={item.size} type="button" onClick={() => { setInputValue(item.mm.toFixed(2)); setSystem('metric'); setKind('diameter'); setRuler(initialRuler); }} className={`flex justify-between rounded-lg px-3 py-1.5 text-xs font-mono ${result.ringSize.size === item.size ? 'bg-primary/15 text-primary' : 'text-muted-foreground'}`}>
                    <span>US {item.size}</span><span>{item.mm.toFixed(1)} mm</span>
                  </button>
                ))}
              </div>
            </section>
            <section className="rounded-xl bg-card p-4">
              <p className="mb-2 text-xs font-semibold text-primary">မြန်မာ MM Size ဇယား — ရွေးချယ်ရန်</p>
              <p className="mb-3 text-[10px] text-muted-foreground">ဦးထုံရွှေပန်းထိမ်၏ ထုတ်ပြန်ထားသော MM Size ဇယား။ ရွေးချယ်ပါက ဇယားပါ အတွင်းအချင်းဖြင့် တွက်ချက်ပေးမည်။</p>
              <div className="grid grid-cols-2 gap-1">
                {MYANMAR_RING_SIZES.map(item => <button key={item.size} type="button"
                  onClick={() => { setInputValue(item.diameterMm.toFixed(2)); setSystem('metric'); setKind('diameter'); setRuler(initialRuler); }}
                  className={`flex justify-between rounded-lg px-3 py-1.5 text-xs font-mono ${result.myanmarSize.size === item.size ? 'bg-primary/15 text-primary' : 'text-muted-foreground'}`}>
                  <span>MM {item.size}</span><span>{item.diameterMm.toFixed(2)} mm</span>
                </button>)}
              </div>
            </section>
              </div>
            </details>
          )}
        </>
      ) : (
        <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">တိုင်းတာမှုတန်ဖိုး ထည့်သွင်းပါ။ သုညထက်ကြီးသော တန်ဖိုးလိုအပ်ပါသည်။</p>
      )}
      <p className="text-[11px] text-muted-foreground">မှတ်ချက် — ဤတွက်ချက်မှုသည် အတွင်းအချင်းနှင့် ပတ်လည်အရှည်၏ ဂျီဩမေတြီပြောင်းလဲမှုကို အသုံးပြုထားသည်။ လက်စွပ်/လက်ကောက် fitting အတွက် အမှန်တကယ်ပစ္စည်းဖြင့် စမ်းသပ်တိုင်းတာရန် လိုအပ်နိုင်သည်။</p>
    </div>
  );
}
