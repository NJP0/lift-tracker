import { useState } from 'react';
import { Train } from './screens/Train';
import { Recovery } from './screens/Recovery';
import { History } from './screens/History';
import { Exercises } from './screens/Exercises';
import { Settings } from './screens/Settings';
import { Food } from './screens/Food';

const TABS = [
  { id: 'train', label: 'Train', icon: '🏋️', Screen: Train },
  { id: 'recovery', label: 'Recovery', icon: '🔋', Screen: Recovery },
  { id: 'food', label: 'Food', icon: '🍽️', Screen: Food },
  { id: 'history', label: 'History', icon: '📅', Screen: History },
  { id: 'exercises', label: 'Exercises', icon: '📈', Screen: Exercises },
  { id: 'settings', label: 'Settings', icon: '⚙️', Screen: Settings },
] as const;

export function App() {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('train');
  const { Screen } = TABS.find((t) => t.id === tab)!;
  return (
    <>
      <main><Screen key={tab} /></main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={t.id === tab ? 'on' : ''} onClick={() => setTab(t.id)}>
            <span className="tab-icon" aria-hidden>{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </>
  );
}
