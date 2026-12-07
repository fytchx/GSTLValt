import React from 'react';
import { SurvivorsGame } from './survivors/ui/SurvivorsGame';

// The Survivors slice is the game now. The old ARPG (gear, loot, bag, forge,
// talents, 6-slot grid) stays in the repo, dormant, behind ?legacy.
const LEGACY =
  typeof location !== 'undefined' && new URLSearchParams(location.search).has('legacy');
// Loaded only when asked for, so the Survivors bundle stays small.
const LegacyHUD = React.lazy(() =>
  import('./components/BattleHUD').then((m) => ({ default: m.BattleHUD })),
);

interface ErrorBoundaryState {
  error: Error | null;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  render(): React.ReactNode {
    if (this.state.error) {
      return (
        <div
          style={{
            minHeight: '100vh',
            backgroundColor: '#0e0f13',
            color: '#e8ebf2',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            textAlign: 'center',
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <h2 style={{ color: '#d99947', marginBottom: 8 }}>DSTLV failed to start</h2>
          <p style={{ color: '#9ca3b5', maxWidth: 460 }}>{this.state.error.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

export const App: React.FC = () => {
  return (
    <AppErrorBoundary>
      {LEGACY ? (
        <React.Suspense fallback={null}>
          <LegacyHUD />
        </React.Suspense>
      ) : (
        <SurvivorsGame />
      )}
    </AppErrorBoundary>
  );
};

export default App;
