import { Component, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type LoadBoundaryProps = {
  children: ReactNode;
  /** The address. Going to another page clears the error. */
  resetKey?: string;
  /** Shown instead of the message, for a part the page can do without. */
  fallback?: ReactNode;
  /** Space around the message, where the page around it has none. */
  className?: string;
};

/** Catches a page that couldn't be downloaded, such as after losing the connection or an update of dawn. */
export class LoadBoundary extends Component<LoadBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(previous: LoadBoundaryProps) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    if (this.props.fallback !== undefined) return this.props.fallback;
    return (
      <div role="alert" className={cn("mx-auto max-w-[77.5rem]", this.props.className)}>
        <h1 className="text-[2rem] font-semibold leading-tight">This page didn't load</h1>
        <p className="mt-1.5 text-muted-foreground">Check your connection, then reload the page.</p>
        <Button type="button" className="mt-5 text-base" onClick={() => window.location.reload()}>Reload the page</Button>
      </div>
    );
  }
}
