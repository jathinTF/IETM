import {
  BookOpen,
  ListChecks,
  Wrench,
  Package,
  Cable,
  Workflow,
  CheckSquare,
  Folder,
  FileText,
} from 'lucide-react';
import { DataModuleType } from './api';

export const typeMeta: Record<
  DataModuleType,
  { label: string; icon: typeof BookOpen; color: string }
> = {
  DESCRIPTIVE: { label: 'Descriptive', icon: BookOpen, color: 'text-sky-400' },
  PROCEDURAL: { label: 'Procedure', icon: ListChecks, color: 'text-emerald-400' },
  FAULT: { label: 'Fault Isolation', icon: Wrench, color: 'text-amber-400' },
  IPC: { label: 'Parts Catalog', icon: Package, color: 'text-violet-400' },
  WIRING: { label: 'Wiring', icon: Cable, color: 'text-orange-400' },
  PROCESS: { label: 'Process', icon: Workflow, color: 'text-cyan-400' },
  CHECKLIST: { label: 'Checklist', icon: CheckSquare, color: 'text-teal-400' },
  CONTAINER: { label: 'Section', icon: Folder, color: 'text-slate-400' },
};

export function TypeIcon({ type, className }: { type: DataModuleType; className?: string }) {
  const Icon = typeMeta[type]?.icon ?? FileText;
  return <Icon className={className ?? `h-4 w-4 ${typeMeta[type]?.color ?? ''}`} />;
}

export const statusColor: Record<string, string> = {
  DRAFT: 'bg-slate-500/15 text-slate-300',
  IN_REVIEW: 'bg-amber-500/15 text-amber-300',
  APPROVED: 'bg-sky-500/15 text-sky-300',
  PUBLISHED: 'bg-emerald-500/15 text-emerald-300',
  ARCHIVED: 'bg-zinc-500/15 text-zinc-400',
};

export const statusLabel: Record<string, string> = {
  DRAFT: 'Draft',
  IN_REVIEW: 'In review',
  APPROVED: 'Approved',
  PUBLISHED: 'Published',
  ARCHIVED: 'Archived',
};

export const roleColor: Record<string, string> = {
  ADMIN: 'bg-rose-500/15 text-rose-300',
  AUTHOR: 'bg-sky-500/15 text-sky-300',
  REVIEWER: 'bg-amber-500/15 text-amber-300',
  VIEWER: 'bg-emerald-500/15 text-emerald-300',
};
