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

type SettingsPatch = {
  branding?: Partial<AppSettings['branding']>;
  features?: Partial<AppSettings['features']>;
  authoring?: Partial<AppSettings['authoring']>;
};

export function mergeSettings(base: AppSettings, patch?: SettingsPatch | null): AppSettings {
  if (!patch || typeof patch !== 'object') return base;
  return {
    branding: { ...base.branding, ...(patch.branding ?? {}) },
    features: { ...base.features, ...(patch.features ?? {}) },
    authoring: { ...base.authoring, ...(patch.authoring ?? {}) },
  };
}
