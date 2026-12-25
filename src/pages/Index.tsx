import { lazy, Suspense, useState } from 'react';
import { BottomNav, type TabId } from '@/components/BottomNav';
import { AppThemeProvider } from '@/components/AppThemeProvider';

const HomeScreen = lazy(() => import('@/screens/HomeScreen').then(module => ({ default: module.HomeScreen })));
const CalculatorScreen = lazy(() => import('@/screens/CalculatorScreen').then(module => ({ default: module.CalculatorScreen })));
const GoldMarketScreen = lazy(() => import('@/screens/GoldMarketScreen').then(module => ({ default: module.GoldMarketScreen })));
const FinancialMarketScreen = lazy(() => import('@/screens/FinancialMarketScreen').then(module => ({ default: module.FinancialMarketScreen })));
const GramConverterScreen = lazy(() => import('@/screens/GramConverterScreen').then(module => ({ default: module.GramConverterScreen })));
const SettingsScreen = lazy(() => import('@/screens/SettingsScreen').then(module => ({ default: module.SettingsScreen })));
const SizingScreen = lazy(() => import('@/screens/SizingScreen').then(module => ({ default: module.SizingScreen })));
const AlloyWorkshopScreen = lazy(() => import('@/screens/AlloyWorkshopScreen').then(module => ({ default: module.AlloyWorkshopScreen })));

function ScreenLoadingFallback() {
  return (
    <main className="flex min-h-[55vh] items-center justify-center px-4 pb-28" role="status" aria-live="polite" aria-label="စာမျက်နှာ ဖွင့်နေသည်">
      <div className="flex flex-col items-center gap-3 text-muted-foreground">
        <span className="h-7 w-7 animate-spin rounded-full border-2 border-primary/25 border-t-primary" aria-hidden="true" />
        <span className="text-xs">စာမျက်နှာ ဖွင့်နေသည်…</span>
      </div>
    </main>
  );
}

const Index = () => {
  const [tab, setTab] = useState<TabId>('home');
  return (
    <AppThemeProvider>
      <div className="min-h-screen bg-background text-foreground max-w-lg mx-auto">
        <Suspense fallback={<ScreenLoadingFallback />}>
          {tab === 'home' && <HomeScreen />}
          {tab === 'calculator' && <CalculatorScreen />}
          {tab === 'market' && <GoldMarketScreen />}
          {tab === 'finance' && <FinancialMarketScreen />}
          {tab === 'gram' && <GramConverterScreen />}
          {tab === 'sizing' && <SizingScreen />}
          {tab === 'workshop' && <AlloyWorkshopScreen />}
          {tab === 'settings' && <SettingsScreen />}
        </Suspense>
        <BottomNav active={tab} onChange={setTab} />
      </div>
    </AppThemeProvider>
  );
};

export default Index;
