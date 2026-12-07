// Survivors root: Campfire (class + 2-of-3 starters) -> run -> end screen.

import React, { useCallback, useState } from 'react';
import { CampfireHub, loadLastSetup, type RunSetup } from './CampfireHub';
import { SurvivorsHUD } from './SurvivorsHUD';
import './survivors.css';

export const SurvivorsGame: React.FC = () => {
  const [setup, setSetup] = useState<RunSetup | null>(null);
  const [runKey, setRunKey] = useState(0);
  const start = useCallback((s: RunSetup) => {
    setSetup(s);
    setRunKey((k) => k + 1);
  }, []);
  if (!setup) return <CampfireHub onStart={start} />;
  return (
    <SurvivorsHUD
      key={runKey}
      setup={setup}
      onRestart={() => start(setup ?? loadLastSetup())}
      onQuit={() => setSetup(null)}
    />
  );
};

export default SurvivorsGame;
