// If a fault slips through, the player sees this card and not an empty page. The last saved month is still there.
import { Component, type ReactNode } from 'react';
import { SAVE } from './useGame';

export class SafetyNet extends Component<{ children: ReactNode }, { fault: string | null }> {
  state = { fault: null as string | null };
  static getDerivedStateFromError(e: unknown) {
    return { fault: String(e) };
  }
  render() {
    if (this.state.fault === null) return this.props.children;
    const startOver = () => {
      localStorage.removeItem(SAVE);
      location.reload();
    };
    return (
      <section className="card decision" role="alert">
        <h2>Something broke</h2>
        <p className="story">This is a fault in the game, not something you did. Your last saved month is still there.</p>
        <p className="note">What went wrong: {this.state.fault}</p>
        <div className="row">
          <button type="button" className="btn" onClick={() => location.reload()}>Back to my game</button>
          <button type="button" className="btn quiet" onClick={startOver}>Start a new game</button>
        </div>
      </section>
    );
  }
}
