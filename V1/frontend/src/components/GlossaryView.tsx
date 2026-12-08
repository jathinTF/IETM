import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookA, Plus, Trash2, Search } from 'lucide-react';
import { api, GlossaryTerm } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Modal, Field } from './Modal';

export function GlossaryView({ publicationId, editable = true }: { publicationId: string; editable?: boolean }) {
  const { hasRole } = useAuth();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const canManage = hasRole('ADMIN', 'AUTHOR') && editable;

  const { data } = useQuery({
    queryKey: ['glossary', publicationId],
    queryFn: async () =>
      (await api.get<GlossaryTerm[]>(`/publications/${publicationId}/glossary`)).data,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => api.delete(`/glossary/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['glossary', publicationId] }),
  });

  const filtered = useMemo(
    () =>
      (data ?? []).filter(
        (t) =>
          t.term.toLowerCase().includes(search.toLowerCase()) ||
          t.definition.toLowerCase().includes(search.toLowerCase()) ||
          (t.abbreviation ?? '').toLowerCase().includes(search.toLowerCase()),
      ),
    [data, search],
  );

  const grouped = useMemo(() => {
    const map = new Map<string, GlossaryTerm[]>();
    for (const t of filtered) {
      const letter = t.term.charAt(0).toUpperCase();
      if (!map.has(letter)) map.set(letter, []);
      map.get(letter)!.push(t);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [filtered]);

  return (
    <div className="mx-auto max-w-3xl px-8 py-8">
      <div className="mb-5 flex items-center justify-between border-b border-white/5 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <BookA className="h-4 w-4 text-[var(--color-brand-400)]" />
            <span>Glossary</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-white">Glossary &amp; Abbreviations</h1>
        </div>
        {canManage && (
          <button className="btn-primary no-print" onClick={() => setShowAdd(true)}>
            <Plus className="h-4 w-4" />
            Add term
          </button>
        )}
      </div>

      <div className="relative mb-5 no-print">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input
          className="input pl-9"
          placeholder="Filter terms…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="space-y-6">
        {grouped.map(([letter, items]) => (
          <div key={letter}>
            <div className="mb-2 text-sm font-bold text-[var(--color-brand-400)]">{letter}</div>
            <dl className="space-y-3">
              {items.map((t) => (
                <div key={t.id} className="group flex gap-3 rounded-lg border border-white/5 bg-[var(--color-ink-850)] p-3">
                  <div className="flex-1">
                    <dt className="font-semibold text-white">
                      {t.term}
                      {t.abbreviation && (
                        <span className="ml-2 rounded bg-white/5 px-1.5 py-0.5 text-xs font-normal text-slate-400">
                          {t.abbreviation}
                        </span>
                      )}
                    </dt>
                    <dd className="mt-1 text-sm text-slate-300">{t.definition}</dd>
                  </div>
                  {canManage && (
                    <button
                      onClick={() => remove.mutate(t.id)}
                      className="hidden h-7 text-rose-300 group-hover:block no-print"
                      title="Delete term"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </dl>
          </div>
        ))}
        {!filtered.length && (
          <div className="py-12 text-center text-sm text-slate-500">No glossary terms yet.</div>
        )}
      </div>

      <AddTermModal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        publicationId={publicationId}
      />
    </div>
  );
}

function AddTermModal({
  open,
  onClose,
  publicationId,
}: {
  open: boolean;
  onClose: () => void;
  publicationId: string;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState({ term: '', abbreviation: '', definition: '' });
  const [error, setError] = useState('');

  const create = useMutation({
    mutationFn: async () => api.post('/glossary', { ...form, publicationId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['glossary', publicationId] });
      setForm({ term: '', abbreviation: '', definition: '' });
      onClose();
    },
    onError: (e: any) => setError(e?.response?.data?.message?.toString() || 'Failed to add term'),
  });

  return (
    <Modal open={open} onClose={onClose} title="Add Glossary Term">
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <Field label="Term *">
              <input className="input" value={form.term} onChange={(e) => setForm({ ...form, term: e.target.value })} />
            </Field>
          </div>
          <Field label="Abbreviation">
            <input className="input" value={form.abbreviation} onChange={(e) => setForm({ ...form, abbreviation: e.target.value })} />
          </Field>
        </div>
        <Field label="Definition *">
          <textarea className="input h-24 resize-none" value={form.definition} onChange={(e) => setForm({ ...form, definition: e.target.value })} />
        </Field>
        {error && <div className="text-sm text-rose-400">{error}</div>}
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button
            className="btn-primary"
            disabled={!form.term.trim() || !form.definition.trim() || create.isPending}
            onClick={() => { setError(''); create.mutate(); }}
          >
            Add term
          </button>
        </div>
      </div>
    </Modal>
  );
}
