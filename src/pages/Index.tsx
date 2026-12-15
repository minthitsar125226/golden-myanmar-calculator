import { useState } from 'react';
import { BottomNav, type TabId } from '@/components/BottomNav';
import { HomeScreen } from '@/screens/HomeScreen';
import { CalculatorScreen } from '@/screens/CalculatorScreen';
import { GoldMarketScreen } from '@/screens/GoldMarketScreen';
import { FinancialMarketScreen } from '@/screens/FinancialMarketScreen';
import { GramConverterScreen } from '@/screens/GramConverterScreen';
import { SettingsScreen } from '@/screens/SettingsScreen';
import { SizingScreen } from '@/screens/SizingScreen';
import { AlloyWorkshopScreen } from '@/screens/AlloyWorkshopScreen';

const Index = () => {
  const [tab, setTab] = useState<TabId>('home');
  return (
    <div className="min-h-screen bg-background text-foreground max-w-lg mx-auto">
      {tab === 'home' && <HomeScreen />}
      {tab === 'calculator' && <CalculatorScreen />}
      {tab === 'market' && <GoldMarketScreen />}
      {tab === 'finance' && <FinancialMarketScreen />}
      {tab === 'gram' && <GramConverterScreen />}
      {tab === 'sizing' && <SizingScreen />}
      {tab === 'workshop' && <AlloyWorkshopScreen />}
      {tab === 'settings' && <SettingsScreen />}
      <BottomNav active={tab} onChange={setTab} />
    </div>
  );
};
export default Index;
