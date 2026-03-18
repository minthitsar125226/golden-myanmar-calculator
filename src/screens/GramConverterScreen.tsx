import { useState } from 'react';
import { fromGramsOld, fromGramsNew, formatWeight } from '@/lib/goldUtils';
import { AppFooter } from '@/components/AppFooter';

export function GramConverterScreen() {
  const [grams, setGrams] = useState('');
  const g = parseFloat(grams) || 0;
  const resultOld = g > 0 ? fromGramsOld(g) : null;
  const resultNew = g > 0 ? fromGramsNew(g) : null;

  return (
    <div className="px-4 pb-28 space-y-4">
      <h2 className="text-lg font-bold text-primary text-center pt-2">
        Gram မှ ကျပ်/ပဲ/ရွေး ပြောင်းရန်
      </h2>

      <div className="bg-card rounded-xl p-4 gold-ring space-y-2">
        <label className="text-[10px] uppercase tracking-widest text-primary/60 font-medium">
          ဂရမ် (Gram) ထည့်ပါ
        </label>
        <input
          type="number"
          value={grams}
          onChange={(e) => setGrams(e.target.value)}
          placeholder="e.g. 50"
          className="w-full bg-input gold-ring focus:ring-2 focus:ring-primary/50 rounded-lg p-3 text-foreground text-lg font-mono outline-none"
        />
      </div>

      {resultOld && (
        <div className="bg-card rounded-xl p-4 gold-glow space-y-2">
          <p className="text-xs text-muted-foreground uppercase tracking-widest">
            ချိန်စနစ်ဟောင်း (1 ကျပ် = 16.606g)
          </p>
          <p className="text-2xl font-bold text-primary font-mono">{formatWeight(resultOld)}</p>
          <p className="text-xs text-muted-foreground">
            {resultOld.kyat} ကျပ်၊ {resultOld.pae} ပဲ၊ {resultOld.yway} ရွေး
          </p>
        </div>
      )}

      {resultNew && (
        <div className="bg-card rounded-xl p-4 gold-ring space-y-2">
          <p className="text-xs text-muted-foreground uppercase tracking-widest">
            ချိန်စနစ်သစ် (1 ကျပ် = 16.329g)
          </p>
          <p className="text-2xl font-bold text-primary font-mono">{formatWeight(resultNew)}</p>
          <p className="text-xs text-muted-foreground">
            {resultNew.kyat} ကျပ်၊ {resultNew.pae} ပဲ၊ {resultNew.yway} ရွေး
          </p>
        </div>
      )}

      <div className="bg-card rounded-xl p-4 gold-ring">
        <p className="text-xs text-muted-foreground mb-2 uppercase tracking-widest">ကိုးကားချက်</p>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="text-muted-foreground">စနစ်ဟောင်း:</div>
          <div className="text-foreground font-mono">1 ကျပ် = 16.606g</div>
          <div className="text-muted-foreground">စနစ်သစ်:</div>
          <div className="text-foreground font-mono">1 ကျပ် = 16.329g</div>
        </div>
      </div>

      <AppFooter />
    </div>
  );
}
