import type { ContentBlock, DataModuleType } from './api';

let seq = 0;
export function newBlockId() {
  seq += 1;
  return `b${Date.now().toString(36)}${seq}`;
}

export interface ContentTemplate {
  id: string;
  label: string;
  description: string;
  blocks: () => ContentBlock[];
}

export const CONTENT_TEMPLATES: ContentTemplate[] = [
  {
    id: 'blank',
    label: 'Empty module',
    description: 'Start with a blank page and add blocks yourself.',
    blocks: () => [],
  },
  {
    id: 'description',
    label: 'System description',
    description: 'Overview, main components, and an effectivity note.',
    blocks: () => [
      { id: newBlockId(), type: 'heading', level: 2, text: 'Description' },
      {
        id: newBlockId(),
        type: 'paragraph',
        text: 'State what this assembly is, where it is installed, and what function it performs.',
      },
      { id: newBlockId(), type: 'heading', level: 3, text: 'Major components' },
      {
        id: newBlockId(),
        type: 'list',
        ordered: false,
        items: ['Component — function', 'Component — function', 'Component — function'],
      },
      {
        id: newBlockId(),
        type: 'note',
        text: 'Confirm model, series, and serial-range effectivity before using this data module.',
      },
    ],
  },
  {
    id: 'procedure',
    label: 'Procedure',
    description: 'Safety warning followed by numbered steps and sub-steps.',
    blocks: () => [
      {
        id: newBlockId(),
        type: 'warning',
        text: 'Isolate energy sources and verify a zero-energy state before you start.',
      },
      { id: newBlockId(), type: 'heading', level: 2, text: 'Procedure' },
      {
        id: newBlockId(),
        type: 'procedure',
        steps: [
          { text: 'Prepare the work area and collect the required tools and consumables.', substeps: ['Record the equipment serial number.'] },
          { text: 'Perform the task.', substeps: ['Follow the torque and sequence given in the figure.'] },
          { text: 'Restore the equipment to a serviceable condition and record the action.' },
        ],
      },
      {
        id: newBlockId(),
        type: 'note',
        text: 'Replace the placeholder steps with the approved maintenance procedure.',
      },
    ],
  },
  {
    id: 'checklist',
    label: 'Checklist',
    description: 'A short ordered checklist for inspections and sign-off.',
    blocks: () => [
      { id: newBlockId(), type: 'heading', level: 2, text: 'Checklist' },
      {
        id: newBlockId(),
        type: 'list',
        ordered: true,
        items: [
          'Verify the equipment configuration matches this data module.',
          'Inspect for damage, leaks, and loose fasteners.',
          'Complete the functional check.',
          'Record the result in the maintenance log.',
        ],
      },
      {
        id: newBlockId(),
        type: 'note',
        text: 'Stop and raise a fault if any item cannot be signed off.',
      },
    ],
  },
  {
    id: 'safety',
    label: 'Safety notices',
    description: 'Warning, caution, and note blocks ready to edit.',
    blocks: () => [
      { id: newBlockId(), type: 'heading', level: 2, text: 'Safety' },
      { id: newBlockId(), type: 'warning', text: 'Describe the hazard that can cause injury or death.' },
      { id: newBlockId(), type: 'caution', text: 'Describe the hazard that can damage the equipment.' },
      { id: newBlockId(), type: 'note', text: 'Add any condition the technician must know before continuing.' },
    ],
  },
  {
    id: 'specifications',
    label: 'Specification table',
    description: 'A parameter table with units.',
    blocks: () => [
      { id: newBlockId(), type: 'heading', level: 2, text: 'Specifications' },
      {
        id: newBlockId(),
        type: 'table',
        headers: ['Parameter', 'Value', 'Unit'],
        rows: [
          ['', '', ''],
          ['', '', ''],
          ['', '', ''],
        ],
      },
      {
        id: newBlockId(),
        type: 'note',
        text: 'Values apply only to the effectivity stated on this data module.',
      },
    ],
  },
  {
    id: 'wiring',
    label: 'Wiring notes',
    description: 'Wiring caution plus a from/to signal table.',
    blocks: () => [
      { id: newBlockId(), type: 'heading', level: 2, text: 'Wiring' },
      {
        id: newBlockId(),
        type: 'paragraph',
        text: 'Identify the harness, connector, and the sheet this wiring data belongs to.',
      },
      {
        id: newBlockId(),
        type: 'caution',
        text: 'Disconnect power and discharge stored energy before disconnecting connectors.',
      },
      {
        id: newBlockId(),
        type: 'table',
        headers: ['Wire', 'From', 'To', 'Signal'],
        rows: [
          ['', '', '', ''],
          ['', '', '', ''],
        ],
      },
    ],
  },
  {
    id: 'fault',
    label: 'Fault introduction',
    description: 'Symptom statement that leads into the isolation chart.',
    blocks: () => [
      { id: newBlockId(), type: 'heading', level: 2, text: 'Symptom' },
      {
        id: newBlockId(),
        type: 'paragraph',
        text: 'Describe what the operator or technician observes when the fault is present.',
      },
      { id: newBlockId(), type: 'heading', level: 3, text: 'Isolation' },
      {
        id: newBlockId(),
        type: 'note',
        text: 'Follow the fault isolation chart. Do not replace a part until the path identifies a cause.',
      },
    ],
  },
  {
    id: 'ipc',
    label: 'Parts figure introduction',
    description: 'Short introduction for an illustrated parts figure.',
    blocks: () => [
      { id: newBlockId(), type: 'heading', level: 2, text: 'Illustrated parts' },
      {
        id: newBlockId(),
        type: 'paragraph',
        text: 'Callout numbers on the figure match the item numbers in the parts list.',
      },
      {
        id: newBlockId(),
        type: 'note',
        text: 'Order parts by part number. The item number is only an index on the figure.',
      },
    ],
  },
  {
    id: 'section',
    label: 'Section introduction',
    description: 'A heading and a short paragraph for a grouping node.',
    blocks: () => [
      { id: newBlockId(), type: 'heading', level: 2, text: 'Section' },
      {
        id: newBlockId(),
        type: 'paragraph',
        text: 'This section groups the data modules that follow. Replace this text with the scope of the section.',
      },
    ],
  },
];

const TEMPLATE_BY_TYPE: Record<DataModuleType, string> = {
  DESCRIPTIVE: 'description',
  PROCEDURAL: 'procedure',
  FAULT: 'fault',
  IPC: 'ipc',
  WIRING: 'wiring',
  PROCESS: 'procedure',
  CHECKLIST: 'checklist',
  CONTAINER: 'section',
};

export function templateById(id: string) {
  return CONTENT_TEMPLATES.find((template) => template.id === id) ?? CONTENT_TEMPLATES[0];
}

export function templateForType(type: string) {
  const id = TEMPLATE_BY_TYPE[type as DataModuleType] ?? 'description';
  return templateById(id);
}

const INFO_CODE: Record<string, string> = {
  DESCRIPTIVE: '040A',
  PROCEDURAL: '520A',
  FAULT: '420A',
  IPC: '941A',
  WIRING: '051A',
  PROCESS: '600A',
  CHECKLIST: '300A',
  CONTAINER: '000A',
};

export function suggestDmc(prefix: string, type: string) {
  const stem = (prefix || 'DMC').replace(/\s+/g, '').toUpperCase();
  const info = INFO_CODE[type] ?? '000A';
  const seq = Date.now().toString(36).toUpperCase().slice(-5);
  return `${stem}-${info}-${seq}`;
}

function splitTableRow(line: string) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function isSeparatorRow(line: string) {
  return /^[\s|:-]+$/.test(line.trim());
}

/** Turn pasted plain text or light Markdown into content blocks. */
export function blocksFromPlainText(raw: string): ContentBlock[] {
  const chunks = raw.replace(/\r\n/g, '\n').trim().split(/\n{2,}/);
  const blocks: ContentBlock[] = [];

  for (const chunk of chunks) {
    const lines = chunk.split('\n').filter((line) => line.trim().length > 0);
    if (!lines.length) continue;
    const first = lines[0].trim();

    if (first.startsWith('|')) {
      const headers = splitTableRow(lines[0]);
      const rows = lines.slice(1).filter((line) => !isSeparatorRow(line)).map(splitTableRow);
      if (headers.some((cell) => cell.length > 0)) {
        blocks.push({
          id: newBlockId(),
          type: 'table',
          headers,
          rows: rows.length ? rows : [headers.map(() => '')],
        });
        continue;
      }
    }

    const admon = first.match(/^(NOTE|CAUTION|WARNING)\s*:\s*(.*)$/i);
    if (admon) {
      const text = [admon[2], ...lines.slice(1).map((line) => line.trim())].filter(Boolean).join(' ');
      blocks.push({ id: newBlockId(), type: admon[1].toLowerCase(), text });
      continue;
    }

    const heading = first.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      const level = Math.min(heading[1].length + 1, 4);
      blocks.push({ id: newBlockId(), type: 'heading', level, text: heading[2] });
      const rest = lines.slice(1).map((line) => line.trim()).join(' ');
      if (rest) blocks.push({ id: newBlockId(), type: 'paragraph', text: rest });
      continue;
    }

    if (lines.every((line) => /^\s*[-*]\s+/.test(line))) {
      blocks.push({
        id: newBlockId(),
        type: 'list',
        ordered: false,
        items: lines.map((line) => line.replace(/^\s*[-*]\s+/, '').trim()),
      });
      continue;
    }

    const isStep = (line: string) => /^\s*\d+[.)]\s+/.test(line);
    const isSub = (line: string) => /^\s{2,}\S/.test(line);
    if (lines.some(isStep) && lines.every((line) => isStep(line) || isSub(line))) {
      const steps: { text: string; substeps?: string[] }[] = [];
      for (const line of lines) {
        if (isStep(line)) {
          steps.push({ text: line.replace(/^\s*\d+[.)]\s+/, '').trim() });
        } else if (steps.length) {
          const last = steps[steps.length - 1];
          const text = line.replace(/^\s*[-*]\s+/, '').trim();
          last.substeps = [...(last.substeps ?? []), text];
        }
      }
      blocks.push({ id: newBlockId(), type: 'procedure', steps });
      continue;
    }

    blocks.push({ id: newBlockId(), type: 'paragraph', text: lines.map((line) => line.trim()).join(' ') });
  }

  return blocks;
}

export function procedureToText(steps: { text: string; substeps?: string[] }[] | undefined) {
  if (!steps?.length) return '';
  return steps
    .map((step) => [step.text, ...(step.substeps ?? []).map((sub) => `  ${sub}`)].join('\n'))
    .join('\n');
}

export function textToProcedure(raw: string) {
  const steps: { text: string; substeps?: string[] }[] = [];
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue;
    if (/^\s{2,}/.test(line) && steps.length) {
      const last = steps[steps.length - 1];
      last.substeps = [...(last.substeps ?? []), line.trim()];
    } else {
      steps.push({ text: line.trim() });
    }
  }
  return steps.length ? steps : [{ text: '' }];
}
