// The app can live under a sub-path (production: https://unizova.com/aitrading). Vite's `base` sets it at build time.
export const BASE = import.meta.env.BASE_URL.replace(/\/+$/, ''); // '' or '/aitrading'
export const asset = (file) => `${BASE}/${file}`;
