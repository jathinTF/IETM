import axios from 'axios';
import { appBase, appPath } from './public-url';
import type { PartHighlight } from './part-highlight';

export const api = axios.create({ baseURL: `${appBase}/api` });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('ietm_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401 && !location.pathname.startsWith(appPath('/login'))) {
      localStorage.removeItem('ietm_token');
      location.href = appPath('/login');
    }
    return Promise.reject(error);
  },
);

export async function uploadMedia(
  file: File,
  opts: { title?: string; altText?: string; dataModuleId?: string } = {},
): Promise<MediaAsset> {
  const fd = new FormData();
  fd.append('file', file);
  if (opts.title) fd.append('title', opts.title);
  if (opts.altText) fd.append('altText', opts.altText);
  if (opts.dataModuleId) fd.append('dataModuleId', opts.dataModuleId);
  const res = await api.post<MediaAsset>('/media/upload', fd);
  return res.data;
}

// ---- Domain types ----
export function apiMessage(error: unknown, fallback: string) {
  const message = (error as { response?: { data?: { message?: string | string[] } } })?.response?.data
    ?.message;
  if (Array.isArray(message)) return message.join(' ');
  return message || fallback;
}

export interface ApprovalEvent {
  id: string;
  action: string;
  createdAt: string;
  metadata?: { comment?: string; from?: string; to?: string } | null;
  user?: { fullName: string } | null;
}

export interface ApprovalQueueItem {
  id: string;
  code?: string;
  dmc?: string;
  title: string;
  status: string;
  updatedAt: string;
  publication?: { id: string; code: string; title: string; status: string };
}

export interface ApprovalQueue {
  publications: ApprovalQueueItem[];
  modules: ApprovalQueueItem[];
}

export type Role = 'ADMIN' | 'AUTHOR' | 'REVIEWER' | 'VIEWER';

export interface User {
  id: string;
  email: string;
  username: string;
  fullName: string;
  role: Role;
  isActive?: boolean;
  lastLoginAt?: string;
}

export type DataModuleType =
  | 'DESCRIPTIVE'
  | 'PROCEDURAL'
  | 'FAULT'
  | 'IPC'
  | 'WIRING'
  | 'PROCESS'
  | 'CHECKLIST'
  | 'CONTAINER';

export interface Publication {
  id: string;
  code: string;
  title: string;
  description?: string;
  modelIdent?: string;
  status: string;
  security: string;
  issueNumber: string;
  applicability?: string;
  updatedAt: string;
  createdBy?: { id: string; fullName: string };
  _count?: { dataModules: number };
}

export interface TocNode {
  id: string;
  dmc: string;
  title: string;
  type: DataModuleType;
  status: string;
  parentId: string | null;
  orderIndex: number;
  children: TocNode[];
}

export interface ContentBlock {
  id: string;
  type: string;
  [key: string]: any;
}

export interface DataModule {
  id: string;
  dmc: string;
  title: string;
  type: DataModuleType;
  status: string;
  security: string;
  version: number;
  content: ContentBlock[];
  publication: { id: string; code: string; title: string };
  media: MediaAsset[];
  ipcFigures: IpcFigure[];
  faults: { id: string; code: string; title: string; description?: string }[];
  outgoingRefs: { id: string; label?: string; to: { id: string; dmc: string; title: string } }[];
  _count: { annotations: number; children: number };
}

export interface MediaAsset {
  id: string;
  url: string;
  type: string;
  mimeType?: string;
  title?: string;
  altText?: string;
  originalName: string;
  dataModule?: { id: string; title: string } | null;
  markers?: MediaMarker[];
  _count?: { markers: number };
}

export interface Part {
  id: string;
  partNumber: string;
  nsn?: string;
  cageCode?: string;
  name: string;
  description?: string;
  manufacturer?: string;
  unitOfMeasure: string;
  _count?: { items: number; markers: number };
}

export interface PartDetail extends Part {
  items: {
    id: string;
    itemNumber: string;
    quantity: number;
    figure: {
      id: string;
      figureNumber: string;
      title: string;
      media?: { id: string; title?: string; type: string } | null;
      dataModule: {
        id: string;
        dmc: string;
        title: string;
        publication: { id: string; code: string; title: string };
      };
    };
  }[];
  markers: {
    id: string;
    label: string;
    media: { id: string; title?: string; type: string };
  }[];
}

export interface MediaMarker {
  id: string;
  mediaId: string;
  label: string;
  x?: number | null;
  y?: number | null;
  position3d?: string | null;
  normal3d?: string | null;
  partId?: string | null;
  part?: Part | null;
  title?: string | null;
  description?: string | null;
  highlight?: PartHighlight | null;
  orderIndex: number;
}

export interface IpcItem {
  id: string;
  itemNumber: string;
  quantity: number;
  hotspotX?: number;
  hotspotY?: number;
  part: Part;
}

export interface IpcFigure {
  id: string;
  figureNumber: string;
  title: string;
  media?: MediaAsset;
  items: IpcItem[];
}

export interface FaultStep {
  id: string;
  kind: 'QUESTION' | 'ACTION' | 'CAUSE' | 'END';
  text: string;
  detail?: string;
  media?: MediaAsset;
  transitionsFrom: { id: string; toId: string; label: string; orderIndex: number }[];
}

export interface Fault {
  id: string;
  code: string;
  title: string;
  description?: string;
  startStepId?: string;
  steps: FaultStep[];
}

export interface GlossaryTerm {
  id: string;
  publicationId: string;
  term: string;
  abbreviation?: string;
  definition: string;
}

export interface SearchResult {
  query: string;
  count: number;
  results: {
    id: string;
    dmc: string;
    title: string;
    type: DataModuleType;
    snippet: string;
    publication: { id: string; code: string; title: string };
  }[];
}

export interface DashboardStats {
  counts: { publications: number; dataModules: number; parts: number; faults: number; media: number };
  modulesByType: { type: string; count: number }[];
  publicationsByStatus: { status: string; count: number }[];
  recent: {
    id: string;
    dmc: string;
    title: string;
    type: DataModuleType;
    updatedAt: string;
    publication: { id: string; code: string };
  }[];
}
