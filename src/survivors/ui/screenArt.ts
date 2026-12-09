// Screen art cut by scripts/art/cut_screens.py (ui/kit/screens/*).
// kit(name) -> URL, or '' if the piece is missing (CSS falls back to plain styles).

const FILES = import.meta.glob('./kit/screens/*.{png,jpg}', { eager: true, query: '?url', import: 'default' }) as Record<
  string,
  string
>;
const URLS = new Map<string, string>();
for (const [path, url] of Object.entries(FILES)) URLS.set(path.slice(path.lastIndexOf('/') + 1).replace(/\.(png|jpg)$/, ''), url);

export const kit = (name: string): string => URLS.get(name) ?? '';
export const kitBg = (name: string): string => (URLS.has(name) ? `url("${URLS.get(name)}")` : 'none');
