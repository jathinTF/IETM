export interface AppSettings {
  branding: {
    org: string;
    orgShort: string;
    product: string;
    tagline: string;
    footerCredit: string;
    primaryColor: string;
    showDemoLogins: boolean;
  };
  features: {
    search: boolean;
    parts: boolean;
    media: boolean;
    bookmarks: boolean;
    annotations: boolean;
    glossary: boolean;
    commandPalette: boolean;
    print: boolean;
  };
  authoring: {
    dmcPrefix: string;
    autoDmc: boolean;
    seedTemplate: boolean;
    defaultSecurity: string;
    showModuleCodes: boolean;
    contentFont: 'serif' | 'sans';
  };
}

export const DEFAULT_SETTINGS: AppSettings = {
  branding: {
    org: 'TechFLUENT Solutions Pvt Ltd',
    orgShort: 'TechFLUENT',
    product: 'IETM',
    tagline: 'Interactive Electronic Technical Manuals',
    footerCredit: 'Designed and Developed by TechFLUENT Solutions Pvt Ltd',
    primaryColor: '#0ea5e9',
    showDemoLogins: true,
  },
  features: {
    search: true,
    parts: true,
    media: true,
    bookmarks: true,
    annotations: true,
    glossary: true,
    commandPalette: true,
    print: true,
  },
  authoring: {
    dmcPrefix: 'DMC',
    autoDmc: true,
    seedTemplate: true,
    defaultSecurity: 'UNCLASSIFIED',
    showModuleCodes: true,
    contentFont: 'serif',
  },
};

function normalizeHex(input: string) {
  const match = input.trim().match(/^#?([0-9a-fA-F]{6})$/);
  if (!match) return null;
  return `#${match[1].toLowerCase()}`;
}

function mix(hex: string, toward: string, amount: number) {
  const parse = (value: string) => {
    const n = parseInt(value.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const [ar, ag, ab] = parse(hex);
  const [br, bg, bb] = parse(toward);
  const channel = (from: number, to: number) => Math.round(from + (to - from) * amount);
  const channels = [channel(ar, br), channel(ag, bg), channel(ab, bb)];
  return `#${channels.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

export function applyAppearance(settings: AppSettings) {
  const root = document.documentElement;
  root.dataset.contentFont = settings.authoring.contentFont;
  document.title = settings.branding.product || 'IETM';

  const base = normalizeHex(settings.branding.primaryColor);
  if (!base) return;
  root.style.setProperty('--color-brand-300', mix(base, '#ffffff', 0.62));
  root.style.setProperty('--color-brand-400', mix(base, '#ffffff', 0.35));
  root.style.setProperty('--color-brand-500', base);
  root.style.setProperty('--color-brand-600', mix(base, '#0f172a', 0.28));
  root.style.setProperty('--color-brand-700', mix(base, '#0f172a', 0.48));
}
