import { useState } from 'react';

const RING_SIZES = [
  { size: 3, mm: 14.0 },
  { size: 4, mm: 14.8 },
  { size: 5, mm: 15.7 },
  { size: 6, mm: 16.5 },
  { size: 7, mm: 17.3 },
  { size: 8, mm: 18.1 },
  { size: 9, mm: 19.0 },
  { size: 10, mm: 19.8 },
  { size: 11, mm: 20.6 },
  { size: 12, mm: 21.4 },
  { size: 13, mm: 22.2 },
];

export function SizingScreen() {
  const [diameter, setDiameter] = useState(17.3);
  const [mode, setMode] = useState<'ring' | 'bangle'>('ring');

  const closestSize = RING_SIZES.reduce((prev, curr) =>
    Math.abs(curr.mm - diameter) < Math.abs(prev.mm - diameter) ? curr : prev
  );

  const circleSize = Math.min(diameter * 12, 280);

  return (
    <div className="px-4 pb-28 space-y-6">
      {/* Mode toggle */}
      <div className="flex gap-1 bg-card rounded-xl p-1">
        {(['ring', 'bangle'] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`flex-1 py-2 text-xs font-medium rounded-lg transition-colors ${
              mode === m
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground'
            }`}
          >
            {m === 'ring' ? 'လက်စွပ်' : 'လက်ကောက်'}
          </button>
        ))}
      </div>

      {/* Circle display */}
      <div className="flex flex-col items-center gap-4">
        <div className="relative flex items-center justify-center" style={{ height: 300 }}>
          <div
            className="rounded-full border-2 border-primary/80 transition-all duration-200"
            style={{
              width: circleSize,
              height: circleSize,
              boxShadow: '0 0 30px hsl(46 65% 52% / 0.15), inset 0 0 20px hsl(46 65% 52% / 0.05)',
            }}
          />
          <div className="absolute text-center">
            <p className="text-2xl font-bold text-primary font-mono">{diameter.toFixed(1)} mm</p>
            {mode === 'ring' && (
              <p className="text-sm text-muted-foreground">
                Size {closestSize.size}
              </p>
            )}
          </div>
        </div>

        {/* Slider */}
        <div className="w-full max-w-xs space-y-2">
          <input
            type="range"
            min={mode === 'ring' ? 12 : 50}
            max={mode === 'ring' ? 25 : 80}
            step={0.1}
            value={diameter}
            onChange={(e) => setDiameter(parseFloat(e.target.value))}
            className="w-full accent-primary"
          />
          <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
            <span>{mode === 'ring' ? '12mm' : '50mm'}</span>
            <span>{mode === 'ring' ? '25mm' : '80mm'}</span>
          </div>
        </div>
      </div>

      {/* Ring size chart */}
      {mode === 'ring' && (
        <div className="bg-card rounded-xl p-4 gold-ring">
          <p className="text-xs uppercase tracking-widest text-primary/60 font-medium mb-3">
            လက်စွပ် အရွယ်အစား ဇယား
          </p>
          <div className="grid grid-cols-2 gap-1">
            {RING_SIZES.map((rs) => (
              <div
                key={rs.size}
                className={`flex justify-between px-3 py-1.5 rounded-lg text-xs font-mono ${
                  closestSize.size === rs.size
                    ? 'bg-primary/20 text-primary'
                    : 'text-muted-foreground'
                }`}
              >
                <span>Size {rs.size}</span>
                <span>{rs.mm} mm</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
