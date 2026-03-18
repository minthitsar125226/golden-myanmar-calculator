import { Phone } from 'lucide-react';

export function AppFooter() {
  return (
    <div className="text-center py-4 space-y-1 border-t border-border">
      <p className="text-xs font-semibold text-primary">App by MinThitSarAung</p>
      <a href="tel:09777429848" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors">
        <Phone size={12} />
        09777429848
      </a>
    </div>
  );
}
