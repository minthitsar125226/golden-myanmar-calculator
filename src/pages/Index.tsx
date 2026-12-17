import { useState } from 'react';
import { BottomNav, type TabId } from '@/components/BottomNav';
import { HomeScreen } from '@/screens/HomeScreen';
import { CalculatorScreen } from '@/screens/CalculatorScreen';
import { GramConverterScreen } from '@/screens/GramConverterScreen';
import { SettingsScreen } from '@/screens/SettingsScreen';
import { RingDetectionScreen } from '@/screens/RingDetectionScreen';

const Index = () => {
  const [tab, setTab] = useState<TabId>('home');

  return (
    <div className="min-h-screen bg-background text-foreground max-w-lg mx-auto">
      {tab === 'home' && <HomeScreen />}
      {tab === 'calculator' && <CalculatorScreen />}
      {tab === 'gram' && <GramConverterScreen />}
      {tab === 'ring' && <RingDetectionScreen />}
      {tab === 'settings' && <SettingsScreen />}
      <BottomNav active={tab} onChange={setTab} />
    </div>
  );
};

export default Index;
