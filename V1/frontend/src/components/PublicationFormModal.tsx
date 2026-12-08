import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { api, Publication } from '../lib/api';
import { useAppConfig } from '../lib/config';
import { Modal, Field } from './Modal';

const SECURITY = ['UNCLASSIFIED', 'RESTRICTED', 'CONFIDENTIAL', 'SECRET'];

const emptyForm = {
  code: '',
  title: '',
  description: '',
  modelIdent: '',
  issueNumber: '001',
  applicability: '',
  security: 'UNCLASSIFIED',
};

export function publicationIsEditable(status?: string) {
  return status === 'DRAFT';
}

export function publicationCanRevise(status?: string) {
  return status === 'PUBLISHED' || status === 'ARCHIVED';
}

export function PublicationFormModal({
  open,
  onClose,
  publication,
}: {
  open: boolean;
  onClose: () => void;
  publication?: Publication | null;
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { authoring } = useAppConfig();
  const editing = Boolean(publication);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (publication) {
      setForm({
        code: publication.code,
        title: publication.title,
        description: publication.description ?? '',
        modelIdent: publication.modelIdent ?? '',
        issueNumber: publication.issueNumber || '001',
        applicability: publication.applicability ?? '',
        security: publication.security || 'UNCLASSIFIED',
      });
    } else {
      setForm({ ...emptyForm, security: authoring.defaultSecurity || 'UNCLASSIFIED' });
    }
    setError('');
  }, [open, publication, authoring.defaultSecurity]);

  const set = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const save = useMutation({
    mutationFn: async () => {
      if (publication) {
        const { code: _code, ...details } = form;
        return (await api.patch(`/publications/${publication.id}`, details)).data as Publication;
      }
      return (await api.post('/publications', form)).data as Publication;
    },
    onSuccess: (pub) => {
      qc.invalidateQueries({ queryKey: ['publications'] });
      qc.invalidateQueries({ queryKey: ['publication', pub.id] });
      onClose();
      if (!editing) navigate(`/publications/${pub.id}`);
    },
    onError: (e: any) => setError(e?.response?.data?.message?.toString() || 'Could not save the publication'),
  });

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit publication' : 'New Publication'}>
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Publication code *" hint={editing ? 'The code stays the same after the publication is created' : 'Unique identifier'}>
            <input
              className="input"
              placeholder="PM-IETM-XXXX-00001-00"
              value={form.code}
              disabled={editing}
              onChange={(e) => set('code', e.target.value)}
            />
          </Field>
          <Field label="Issue number">
            <input className="input" value={form.issueNumber} onChange={(e) => set('issueNumber', e.target.value)} />
          </Field>
        </div>
        <Field label="Title *">
          <input
            className="input"
            placeholder="System Technical Manual"
            value={form.title}
            onChange={(e) => set('title', e.target.value)}
          />
        </Field>
        <Field label="Description">
          <textarea
            className="input h-20 resize-none"
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
          />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Model / product identifier">
            <input className="input" value={form.modelIdent} onChange={(e) => set('modelIdent', e.target.value)} />
          </Field>
          <Field label="Security">
            <select className="input" value={form.security} onChange={(e) => set('security', e.target.value)}>
              {SECURITY.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Applicability">
            <input
              className="input"
              placeholder="Serial No. 1001 and subsequent"
              value={form.applicability}
              onChange={(e) => set('applicability', e.target.value)}
            />
          </Field>
        </div>

        {error && <div className="text-sm text-rose-400">{error}</div>}

        <div className="flex justify-end gap-2 pt-2">
          <button className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn-primary"
            disabled={!form.title.trim() || (!editing && !form.code.trim()) || save.isPending}
            onClick={() => {
              setError('');
              save.mutate();
            }}
          >
            {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {editing ? 'Save' : 'Create'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
