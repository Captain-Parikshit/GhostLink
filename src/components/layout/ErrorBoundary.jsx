import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#0A0A0B', color: '#E8E8EA' }}>
          <span style={{ fontSize: 48, marginBottom: 16 }}>⚠️</span>
          <h1 style={{ fontSize: 24, marginBottom: 8 }}>System Failure</h1>
          <p style={{ color: '#6B6B72', fontSize: 14, maxWidth: 400, textAlign: 'center' }}>
            A critical error occurred in the GhostLink interface.
          </p>
          <button 
            onClick={() => window.location.reload()} 
            style={{ marginTop: 24, padding: '8px 16px', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 8, color: '#E8E8EA', cursor: 'pointer' }}
          >
            Reboot Interface
          </button>
        </div>
      );
    }

    return this.props.children; 
  }
}

export default ErrorBoundary;
