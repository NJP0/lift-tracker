import { useState } from 'react';
import { Train } from './screens/Train';
import { Recovery } from './screens/Recovery';
import { History } from './screens/History';
import { Exercises } from './screens/Exercises';
import { Settings } from './screens/Settings';
import { Food } from './screens/Food';
import { FoodIcon, HistoryIcon, ProgressIcon, RecoveryIcon, SettingsIcon, TrainIcon } from './components/Icons';

const TABS = [
  { id: 'train', label: 'Train', Icon: TrainIcon, Screen: Train },
  { id: 'recovery', label: 'Recovery', Icon: RecoveryIcon, Screen: Recovery },
  { id: 'food', label: 'Food', Icon: FoodIcon, Screen: Food },
  { id: 'history', label: 'History', Icon: HistoryIcon, Screen: History },
  { id: 'exercises', label: 'Exercises', Icon: ProgressIcon, Screen: Exercises },
  { id: 'settings', label: 'Settings', Icon: SettingsIcon, Screen: Settings },
] as const;

export function App() {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('train');
  const { Screen } = TABS.find((t) => t.id === tab)!;
  return (
    <>
      <main><Screen key={tab} /></main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={t.id === tab ? 'on' : ''} aria-current={t.id === tab ? 'page' : undefined} onClick={() => setTab(t.id)}>
            <span className="tab-icon"><t.Icon /></span>
            <span className="tab-label">{t.label}</span>
          </button>
        ))}
      </nav>
    </>
  );
}
