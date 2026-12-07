import { Component, type ReactNode } from 'react';
import { FeedbackPanel } from '@/components/ui/feedback-panel';
import { messages } from '@/lib/i18n';
import { useUIStore } from '@/stores/ui-store';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const lang = useUIStore.getState().lang;
      const copy = messages[lang].errorBoundary;

      return (
        <FeedbackPanel
          variant="error"
          title={copy.title}
          description={this.state.error?.message || copy.fallbackDescription}
          actionLabel={copy.retry}
          onAction={this.handleRetry}
        />
      );
    }

    return this.props.children;
  }
}
