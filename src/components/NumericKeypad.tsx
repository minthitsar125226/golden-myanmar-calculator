import { Delete, X } from 'lucide-react';

interface Props {
  onKey: (key: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  showDot?: boolean;
}

export function NumericKeypad({ onKey, onBackspace, onClear, showDot = false }: Props) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', showDot ? '.' : '', '0', 'back'];

  return (
    <div className="grid grid-cols-3 gap-1.5 p-2">
      {keys.map((k, i) => {
        if (k === 'back') {
          return (
            <button
              key={i}
              onTouchStart={(e) => { e.preventDefault(); onBackspace(); }}
              onClick={onBackspace}
              className="flex items-center justify-center h-12 rounded-lg bg-card gold-ring text-primary active:scale-95 transition-transform"
            >
              <Delete size={20} />
            </button>
          );
        }
        if (k === '') {
          return (
            <button
              key={i}
              onTouchStart={(e) => { e.preventDefault(); onClear(); }}
              onClick={onClear}
              className="flex items-center justify-center h-12 rounded-lg bg-destructive/20 gold-ring text-destructive active:scale-95 transition-transform"
            >
              <X size={20} />
            </button>
          );
        }
        return (
          <button
            key={i}
            onTouchStart={(e) => { e.preventDefault(); onKey(k); }}
            onClick={() => onKey(k)}
            className="flex items-center justify-center h-12 rounded-lg bg-card gold-ring text-foreground text-lg font-mono font-semibold active:scale-95 active:bg-primary/20 transition-all"
          >
            {k}
          </button>
        );
      })}
    </div>
  );
}
