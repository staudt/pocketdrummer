import { render } from 'preact';
import { App } from './ui/App';
import './ui/styles.css';
import './ui/controls.css';
import './ui/selectors.css';

render(<App />, document.getElementById('app')!);
