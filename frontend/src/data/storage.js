import { getDefaultState } from './demo.js';

// Multiple GitHub Pages projects can share a single origin.
const STORAGE_KEY = 'heroes_dashboard_state_v1:' + new URL('.', window.location.href).pathname;

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.campaigns) || !Array.isArray(parsed.leads) || !Array.isArray(parsed.audience)) {
      return getDefaultState();
    }
    return Object.assign(getDefaultState(), parsed);
  } catch (err) {
    console.warn('Fallback to default state:', err);
    return getDefaultState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Could not persist state:', err);
  }
}
