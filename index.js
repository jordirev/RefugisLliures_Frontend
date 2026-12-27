import './src/shell/quietRelease';
import { registerRootComponent } from 'expo';

import App from './App';
if (__DEV__) try {
	const { fetchWithLog } = require('./src/services/fetchWithLog');
	if (fetchWithLog && typeof fetchWithLog === 'function') {
		try {
			if (!global.__originalFetch) global.__originalFetch = global.fetch;
		} catch (e) {
		}
		global.fetch = fetchWithLog;
	}
} catch (e) {
}

registerRootComponent(App);
