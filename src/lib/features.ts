// The Gemini assistant sends customers' first names, visit counts and services to Google.
// It stays hidden unless VITE_RJ_ASSISTANT=on is set in Vercel (and the privacy policy names Google).
export const assistantEnabled = import.meta.env.VITE_RJ_ASSISTANT === 'on';
