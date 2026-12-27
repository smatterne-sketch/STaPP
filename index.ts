import { registerRootComponent } from 'expo';

// Registers the background GPS task at module scope (must load before the app).
import './src/lib/tracker';
import App from './App';

registerRootComponent(App);
