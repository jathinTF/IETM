import { useQuery } from '@tanstack/react-query';
import { createContext, useContext, useEffect } from 'react';
import { api } from './api';
import { applyAppearance, AppSettings, DEFAULT_SETTINGS } from './settings';

const SettingsContext = createContext<AppSettings>(DEFAULT_SETTINGS);

export function ConfigProvider({ children }: { children: React.ReactNode }) {
  const query = useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await api.get<AppSettings>('/settings')).data,
    staleTime: 30_000,
  });
  const settings = query.data ?? DEFAULT_SETTINGS;

  useEffect(() => {
    applyAppearance(settings);
  }, [settings]);

  return <SettingsContext.Provider value={settings}>{children}</SettingsContext.Provider>;
}

export function useAppConfig() {
  return useContext(SettingsContext);
}
