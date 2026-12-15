import { useMemo, useState } from 'react';
import { JewelleryEngineeringPanel } from '@/components/JewelleryEngineeringPanel';
import {
  formatLength,
  lengthToNanometres,
  myanmarRulerToNanometres,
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
      isoSize: Math.round(circumferenceMm),
      rulerDiameter: formatLength(diameterNm, 'mm', 6),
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
            {mode === 'ring' ? (
              <div className="rounded-lg bg-primary/10 p-3">
                <p className="text-xs text-muted-foreground">အနီးစပ်ဆုံး US Ring Size</p>
                <p className="text-2xl font-bold text-primary">US {result.ringSize.size}</p>
                <p className="mt-1 text-sm font-semibold text-foreground">ISO 8653: {result.isoSize} mm</p>
                <p className="text-[10px] text-muted-foreground">ISO အရွယ်အစားသည် အတွင်းပတ်လည်အရှည် (mm) ကို အခြေခံသည်။ US ဇယားပါ အချင်း {result.ringSize.mm.toFixed(1)} mm သည် အနီးစပ်ဆုံးသာဖြစ်သည်။</p>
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
            <section className="rounded-xl bg-card p-4">
              <p className="mb-3 text-xs font-semibold text-primary">US လက်စွပ် Size ဇယား (အနီးစပ်ဆုံး)</p>
              <div className="grid grid-cols-2 gap-1">
                {RING_SIZES.map(item => (
                  <div key={item.size} className={`flex justify-between rounded-lg px-3 py-1.5 text-xs font-mono ${result.ringSize.size === item.size ? 'bg-primary/15 text-primary' : 'text-muted-foreground'}`}>
                    <span>US {item.size}</span><span>{item.mm.toFixed(1)} mm</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      ) : (
        <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">တိုင်းတာမှုတန်ဖိုး ထည့်သွင်းပါ။ သုညထက်ကြီးသော တန်ဖိုးလိုအပ်ပါသည်။</p>
      )}
      <p className="text-[11px] text-muted-foreground">မှတ်ချက် — ဤတွက်ချက်မှုသည် အတွင်းအချင်းနှင့် ပတ်လည်အရှည်၏ ဂျီဩမေတြီပြောင်းလဲမှုကို အသုံးပြုထားသည်။ လက်စွပ်/လက်ကောက် fitting အတွက် အမှန်တကယ်ပစ္စည်းဖြင့် စမ်းသပ်တိုင်းတာရန် လိုအပ်နိုင်သည်။</p>
      <JewelleryEngineeringPanel />
    </div>
  );
}
