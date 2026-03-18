import { useState } from 'react';
import { BottomNav, type TabId } from '@/components/BottomNav';
import { HomeScreen } from '@/screens/HomeScreen';
import { CalculatorScreen } from '@/screens/CalculatorScreen';
import { AmaraAIScreen } from '@/screens/AmaraAIScreen';
import { GramConverterScreen } from '@/screens/GramConverterScreen';
import { SettingsScreen } from '@/screens/SettingsScreen';

const Index = () => {
  const [tab, setTab] = useState<TabId>('home');

  return (
    <div className="min-h-screen bg-background text-foreground max-w-lg mx-auto">
      {tab === 'home' && <HomeScreen />}
      {tab === 'ai' && <AmaraAIScreen />}
      {tab === 'calculator' && <CalculatorScreen />}
      {tab === 'gram' && <GramConverterScreen />}
      {tab === 'settings' && <SettingsScreen />}
      <BottomNav active={tab} onChange={setTab} />
    </div>
  );
};

export default Index;
