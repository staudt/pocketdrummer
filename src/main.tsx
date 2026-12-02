import { render } from 'preact';
import { ensureRunning } from './audio/context';
import { App } from './ui/App';
import './ui/styles.css';
import './ui/controls.css';
import './ui/selectors.css';

render(<App />, document.getElementById('app')!);

// Any touch is a user gesture: use it to wake audio the phone suspended (calls, other apps, idle).
window.addEventListener('pointerdown', () => void ensureRunning(), { capture: true, passive: true });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void ensureRunning();
});
