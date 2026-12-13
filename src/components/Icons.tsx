import type { ReactNode } from 'react';

const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

export const TrainIcon = () => <Svg><path d="M6.5 6.5v11M3.5 9v6M17.5 6.5v11M20.5 9v6M6.5 12h11" /></Svg>;
export const RecoveryIcon = () => <Svg><path d="M3 12h4l2.5-6 5 12 2.5-6h4" /></Svg>;
export const FoodIcon = () => (
  <Svg><path d="M7 3v18M4.5 3v5.5a2.5 2.5 0 0 0 5 0V3" /><path d="M17.5 21V3c-2.2.9-3.5 3.7-3.5 7.2 0 1.8 1.2 2.8 3.5 2.8" /></Svg>
);
export const HistoryIcon = () => (
  <Svg><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8.5 3v4M15.5 3v4" /></Svg>
);
export const ProgressIcon = () => <Svg><path d="M3.5 17l5.5-5.5 4 4 7.5-7.5" /><path d="M15 8h5.5v5.5" /></Svg>;
export const SettingsIcon = () => (
  <Svg>
    <path d="M4 6h9M19 6h1M4 12h3M11 12h9M4 18h11M19 18h1" />
    <circle cx="16" cy="6" r="2.2" /><circle cx="9" cy="12" r="2.2" /><circle cx="17" cy="18" r="2.2" />
  </Svg>
);
