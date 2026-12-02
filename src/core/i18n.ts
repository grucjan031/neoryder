export type Language = 'pl' | 'en';
export const languageKey = 'neoryder:lang';

function initialLanguage(): Language {
  if (import.meta.env?.MODE === 'test' || typeof window === 'undefined')
    return 'pl';
  const query = new URLSearchParams(window.location.search).get('lang');
  if (query === 'en' || query === 'pl') return query;
  try {
    return window.localStorage.getItem(languageKey) === 'en' ? 'en' : 'pl';
  } catch {
    return 'pl';
  }
}

let language = initialLanguage();
export function getLanguage(): Language {
  return language;
}

export function setLanguageForTests(value: Language): void {
  language = value;
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function merge(source: unknown, overlay: unknown): unknown {
  if (typeof source === 'string' && typeof overlay === 'string') return overlay;
  if (Array.isArray(source) && Array.isArray(overlay)) {
    const byId = new Map(overlay.filter(record).map((item) => [item.id, item]));
    const keyed = source.every(
      (item) => record(item) && typeof item.id === 'string',
    );
    return source.map((item, index) =>
      merge(item, keyed ? byId.get(item.id) : overlay[index]),
    );
  }
  if (record(source) && record(overlay)) {
    return Object.fromEntries(
      Object.entries(source).map(([key, value]) => [
        key,
        key === 'id' ? value : merge(value, overlay[key]),
      ]),
    );
  }
  return source;
}

export function localize<T>(
  source: T,
  english: () => unknown,
  _path: string,
): T {
  void _path;
  return language === 'en' ? (merge(source, english()) as T) : source;
}

export function format(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (token, key: string) =>
    Object.hasOwn(vars, key) ? String(vars[key]) : token,
  );
}

export function plural(
  n: number,
  forms: { one: string; few?: string; many?: string; other?: string },
): string {
  const category = new Intl.PluralRules(language).select(n);
  if (category === 'one') return forms.one;
  if (category === 'few' && forms.few !== undefined) return forms.few;
  return forms.other ?? forms.many ?? forms.one;
}
