import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, RotateCcw, Save } from 'lucide-react';
import { api } from '../lib/api';
import { useAppConfig } from '../lib/config';
import { AppSettings, DEFAULT_SETTINGS } from '../lib/settings';

const SECURITY = ['UNCLASSIFIED', 'RESTRICTED', 'CONFIDENTIAL', 'SECRET'];

export function SettingsPanel() {
  const qc = useQueryClient();
  const settings = useAppConfig();
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const save = useMutation({
    mutationFn: async () => (await api.patch<AppSettings>('/settings', draft)).data,
    onSuccess: (next) => {
      qc.setQueryData(['settings'], next);
      setError('');
      setSaved(true);
    },
    onError: (e: any) => {
      const message = e?.response?.data?.message;
      setSaved(false);
      setError(Array.isArray(message) ? message.join(' ') : message || 'Could not save settings');
    },
  });

  const setBrand = (key: keyof AppSettings['branding'], value: string | boolean) => {
    setSaved(false);
    setDraft((current) => ({ ...current, branding: { ...current.branding, [key]: value } }));
  };
  const setFeature = (key: keyof AppSettings['features'], value: boolean) => {
    setSaved(false);
    setDraft((current) => ({ ...current, features: { ...current.features, [key]: value } }));
  };
  const setAuthoring = (key: keyof AppSettings['authoring'], value: string | boolean) => {
    setSaved(false);
    setDraft((current) => ({ ...current, authoring: { ...current.authoring, [key]: value } }));
  };

  return (
    <div className="mt-5 space-y-5">
      <p className="text-sm text-slate-400">
        These settings apply to every user. Names, color, and which areas of the product are
        available can be changed here without editing code.
      </p>

      <section className="card p-5">
        <h2 className="text-sm font-semibold text-white">Identity</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Label text="Organization">
            <input className="input" value={draft.branding.org} onChange={(e) => setBrand('org', e.target.value)} />
          </Label>
          <Label text="Short name">
            <input
              className="input"
              value={draft.branding.orgShort}
              onChange={(e) => setBrand('orgShort', e.target.value)}
            />
          </Label>
          <Label text="Product name">
            <input
              className="input"
              value={draft.branding.product}
              onChange={(e) => setBrand('product', e.target.value)}
            />
          </Label>
          <Label text="Tagline">
            <input
              className="input"
              value={draft.branding.tagline}
              onChange={(e) => setBrand('tagline', e.target.value)}
            />
          </Label>
          <Label text="Footer credit" className="sm:col-span-2">
            <input
              className="input"
              value={draft.branding.footerCredit}
              onChange={(e) => setBrand('footerCredit', e.target.value)}
            />
          </Label>
          <Label text="Brand color">
            <div className="flex items-center gap-2">
              <input
                type="color"
                className="h-10 w-12 cursor-pointer rounded-lg border border-white/10 bg-transparent"
                value={draft.branding.primaryColor}
                onChange={(e) => setBrand('primaryColor', e.target.value)}
              />
              <input
                className="input font-mono"
                value={draft.branding.primaryColor}
                onChange={(e) => setBrand('primaryColor', e.target.value)}
              />
            </div>
          </Label>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="text-sm font-semibold text-white">Features</h2>
        <p className="mt-1 text-xs text-slate-500">
          Hide areas that this deployment does not need. Hidden areas stay in the database.
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <Toggle
            label="Full-text search"
            checked={draft.features.search}
            onChange={(value) => setFeature('search', value)}
          />
          <Toggle
            label="Parts catalog"
            checked={draft.features.parts}
            onChange={(value) => setFeature('parts', value)}
          />
          <Toggle
            label="Media library"
            checked={draft.features.media}
            onChange={(value) => setFeature('media', value)}
          />
          <Toggle
            label="Bookmarks"
            checked={draft.features.bookmarks}
            onChange={(value) => setFeature('bookmarks', value)}
          />
          <Toggle
            label="Annotations"
            checked={draft.features.annotations}
            onChange={(value) => setFeature('annotations', value)}
          />
          <Toggle
            label="Glossary tab"
            checked={draft.features.glossary}
            onChange={(value) => setFeature('glossary', value)}
          />
          <Toggle
            label="Quick search (Ctrl+K)"
            checked={draft.features.commandPalette}
            onChange={(value) => setFeature('commandPalette', value)}
          />
          <Toggle
            label="Print"
            checked={draft.features.print}
            onChange={(value) => setFeature('print', value)}
          />
          <Toggle
            label="Demo accounts on the sign-in page"
            checked={draft.branding.showDemoLogins}
            onChange={(value) => setBrand('showDemoLogins', value)}
          />
        </div>
      </section>

      <section className="card p-5">
        <h2 className="text-sm font-semibold text-white">Authoring</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Label text="Data module code prefix">
            <input
              className="input font-mono"
              value={draft.authoring.dmcPrefix}
              onChange={(e) => setAuthoring('dmcPrefix', e.target.value)}
            />
          </Label>
          <Label text="Default security classification">
            <select
              className="input"
              value={draft.authoring.defaultSecurity}
              onChange={(e) => setAuthoring('defaultSecurity', e.target.value)}
            >
              {SECURITY.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
          </Label>
          <Label text="Reading font">
            <select
              className="input"
              value={draft.authoring.contentFont}
              onChange={(e) => setAuthoring('contentFont', e.target.value)}
            >
              <option value="serif">Serif (technical publication)</option>
              <option value="sans">Sans (screen)</option>
            </select>
          </Label>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <Toggle
            label="Suggest a data module code"
            checked={draft.authoring.autoDmc}
            onChange={(value) => setAuthoring('autoDmc', value)}
          />
          <Toggle
            label="Start new modules from a template"
            checked={draft.authoring.seedTemplate}
            onChange={(value) => setAuthoring('seedTemplate', value)}
          />
          <Toggle
            label="Show data module codes"
            checked={draft.authoring.showModuleCodes}
            onChange={(value) => setAuthoring('showModuleCodes', value)}
          />
        </div>
      </section>

      {error && <div className="text-sm text-rose-400">{error}</div>}

      <div className="flex items-center justify-end gap-2">
        {saved && <span className="text-sm text-emerald-400">Saved</span>}
        <button
          className="btn-ghost"
          onClick={() => {
            setDraft(DEFAULT_SETTINGS);
            setSaved(false);
          }}
        >
          <RotateCcw className="h-4 w-4" />
          Load defaults
        </button>
        <button className="btn-primary" disabled={save.isPending} onClick={() => save.mutate()}>
          {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save settings
        </button>
      </div>
    </div>
  );
}

function Label({
  text,
  children,
  className,
}: {
  text: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={className}>
      <span className="mb-1.5 block text-xs font-medium text-slate-400">{text}</span>
      {children}
    </label>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-lg border border-white/5 bg-white/5 px-3 py-2 text-sm text-slate-200">
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}
