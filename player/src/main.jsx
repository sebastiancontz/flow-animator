import { mountPlayer } from './mount.jsx';
import example from './escenas.json';
mountPlayer(document.querySelector('[data-flow-animator]'), example);
