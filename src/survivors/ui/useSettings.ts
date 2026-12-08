import { useEffect, useState } from 'react';
import { getSettings, onSettings, type Settings } from '../settings';

export function useSettings(): Settings {
  const [s, set] = useState(getSettings);
  useEffect(() => onSettings(set), []);
  return s;
}
