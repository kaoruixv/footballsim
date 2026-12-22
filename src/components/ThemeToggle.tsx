import {useState} from 'react';
import {Moon, Sun} from 'lucide-react';

const preferenceKey = 'chronicle-pitch-theme';

export function ThemeToggle({compact=false}:{compact?:boolean}) {
  const [light,setLight] = useState(() => document.documentElement.dataset.theme === 'light');
  const Icon = light ? Moon : Sun;
  const label = light ? 'Switch to dark mode' : 'Switch to light mode';
  function toggle() {
    const theme = light ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem(preferenceKey,theme); } catch { /* Available for this page even if storage is disabled. */ }
    setLight(!light);
  }
  return <button type="button" className="fm-btn" onClick={toggle} title={label} aria-label={label}>
    <Icon size={15} aria-hidden="true"/>{!compact && <span>{light?'Dark mode':'Light mode'}</span>}
  </button>;
}
