import React from 'react'
import { isChunkLoadError, recoverFromChunkError } from '../utils/chunkRecovery'

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error('IntelliX Error Boundary caught:', error, errorInfo)
    if (isChunkLoadError(error)) {
      recoverFromChunkError()
    }
  }

  render() {
    if (this.state.hasError) {
      const chunkError = isChunkLoadError(this.state.error)
      return (
        <div
          className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-dashboard-bg text-dashboard-text"
        >
          <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mb-6">
            <svg className="w-8 h-8 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-dashboard-text mb-2">
            {chunkError ? 'New update available' : 'Something went wrong'}
          </h1>
          <p className="text-dashboard-text-secondary max-w-md mb-8">
            {chunkError
              ? 'A newer version of IntelliX was deployed. Refresh to load the latest files.'
              : 'The application encountered an unexpected error. Please try refreshing the page.'}
          </p>
          <button
            onClick={() => window.location.reload()}
            className="dashboard-btn-primary px-6 py-3 rounded-xl font-bold transition-all"
          >
            Refresh IntelliX
          </button>
          {import.meta.env.DEV && (
            <div className="mt-8 p-4 bg-dashboard-card rounded-xl text-left overflow-auto max-w-2xl border border-dashboard-border">
              <p className="text-red-500 text-xs font-mono">{this.state.error?.toString()}</p>
            </div>
          )}
        </div>
      )
    }

    return this.props.children
  }
}

export default ErrorBoundary

