import { useState } from "react";
import { getClosestMyanmarRingSize, getMyanmarRingSizeTable } from "@/lib/ringSizing";

type SizingMode = "ring" | "bangle";

export function SizingScreen() {
  const [diameter, setDiameter] = useState(17.89);
  const [mode, setMode] = useState<SizingMode>("ring");
  const ringSizes = getMyanmarRingSizeTable();
  const closestSize = getClosestMyanmarRingSize(diameter);
  const circleSize = Math.min(diameter * 12, 280);
  const isRing = mode === "ring";

  const changeMode = (nextMode: SizingMode) => {
    setMode(nextMode);
    setDiameter(nextMode === "ring" ? 17.89 : 60);
  };

  return (
    <div className="px-4 pb-28 space-y-6">
      <div className="flex gap-1 bg-card rounded-xl p-1">
        {(["ring", "bangle"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => changeMode(item)}
            aria-pressed={mode === item}
            className={`flex-1 py-2 text-xs font-medium rounded-lg transition-colors ${mode === item ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          >
            {item === "ring" ? "လက်စွပ်" : "လက်ကောက်"}
          </button>
        ))}
      </div>

      <div className="flex flex-col items-center gap-4">
        <div className="relative flex items-center justify-center" style={{ height: 300 }}>
          <div
            className="rounded-full border-2 border-primary/80 transition-all duration-200"
            style={{
              width: circleSize,
              height: circleSize,
              boxShadow: "0 0 30px hsl(46 65% 52% / 0.15), inset 0 0 20px hsl(46 65% 52% / 0.05)",
            }}
          />
          <div className="absolute text-center">
            <p className="text-2xl font-bold text-primary font-mono">{diameter.toFixed(2)} mm</p>
            {isRing && <p className="text-sm text-muted-foreground">မြန်မာ Size {closestSize.size}</p>}
          </div>
        </div>

        <div className="w-full max-w-xs space-y-2">
          <input
            type="range"
            min={isRing ? 10 : 50}
            max={isRing ? 30 : 80}
            step={0.01}
            value={diameter}
            onChange={(event) => setDiameter(Number(event.target.value))}
            className="w-full accent-primary"
            aria-label={isRing ? "လက်စွပ်အတွင်းအချင်း" : "လက်ကောက်အတွင်းအချင်း"}
          />
          <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
            <span>{isRing ? "10 mm" : "50 mm"}</span>
            <span>{isRing ? "30 mm" : "80 mm"}</span>
          </div>
        </div>
      </div>

      {isRing && (
        <div className="bg-card rounded-xl p-4 gold-ring space-y-2">
          <div>
            <p className="text-xs uppercase tracking-widest text-primary/80 font-medium">မြန်မာ လက်စွပ်အရွယ်အစား ဇယား</p>
            <p className="text-[10px] text-muted-foreground mt-1">Size 15 = 17.89 mm ကို အခြေခံထားသော Project စမ်းသပ်ဇယားဖြစ်ပြီး တရားဝင်စံနှုန်း မဟုတ်သေးပါ။</p>
          </div>
          <div className="grid grid-cols-2 gap-1">
            {ringSizes.map((item) => (
              <div
                key={item.size}
                className={`flex justify-between px-3 py-1.5 rounded-lg text-xs font-mono ${closestSize.size === item.size ? "bg-primary/20 text-primary font-semibold" : "text-muted-foreground"}`}
              >
                <span>Size {item.size}</span>
                <span>{item.diameterMm.toFixed(2)} mm</span>
              </div>
            ))}
          </div>
          <p className="text-[10px] text-muted-foreground">အနီးစပ်ဆုံး Size {closestSize.size} · စက်ဝန်း {closestSize.circumferenceMm.toFixed(2)} mm</p>
        </div>
      )}
    </div>
  );
}
