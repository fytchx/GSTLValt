import React from 'react';
import { SurvivorsGame } from './survivors/ui/SurvivorsGame';

// The old side-scrolling ARPG was retired on 2026-12-07; it lives on in git
// under the tag `arpg-final`.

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
      <SurvivorsGame />
    </AppErrorBoundary>
  );
};

export default App;
