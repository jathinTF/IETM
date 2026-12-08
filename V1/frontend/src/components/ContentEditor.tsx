import { useRef, useState } from 'react';
import { ContentBlock } from '../lib/api';
import {
  CONTENT_TEMPLATES,
  blocksFromPlainText,
  newBlockId,
  procedureToText,
  textToProcedure,
} from '../lib/content-templates';
import {
  ArrowUp,
  ArrowDown,
  Trash2,
  Plus,
  Type,
  AlignLeft,
  Info,
  ListOrdered,
  ListChecks,
  Image as ImageIcon,
  Film,
  FileText,
  Table,
  Link2,
  ClipboardPaste,
} from 'lucide-react';
import { MediaPicker } from './MediaPicker';
import { FormatBar, FormattedText } from '../lib/rich-text';
import { assetUrl } from '../lib/public-url';

const blockTypes: { type: string; label: string; icon: typeof Type }[] = [
  { type: 'heading', label: 'Heading', icon: Type },
  { type: 'paragraph', label: 'Paragraph', icon: AlignLeft },
  { type: 'note', label: 'Note', icon: Info },
  { type: 'caution', label: 'Caution', icon: Info },
  { type: 'warning', label: 'Warning', icon: Info },
  { type: 'list', label: 'List', icon: ListOrdered },
  { type: 'procedure', label: 'Procedure', icon: ListChecks },
  { type: 'table', label: 'Table', icon: Table },
  { type: 'figure', label: 'Drawing / Image', icon: ImageIcon },
  { type: 'video', label: 'Video', icon: Film },
  { type: 'document', label: 'PDF Document', icon: FileText },
  { type: 'reference', label: 'Cross-reference', icon: Link2 },
];

function makeBlock(type: string): ContentBlock {
  switch (type) {
    case 'heading':
      return { id: newBlockId(), type: 'heading', level: 2, text: '' };
    case 'list':
      return { id: newBlockId(), type: 'list', ordered: false, items: [''] };
    case 'procedure':
      return { id: newBlockId(), type: 'procedure', steps: [{ text: '' }] };
    case 'table':
      return {
        id: newBlockId(),
        type: 'table',
        headers: ['Column 1', 'Column 2'],
        rows: [
          ['', ''],
          ['', ''],
        ],
      };
    case 'figure':
      return { id: newBlockId(), type: 'figure', mediaId: '', caption: '' };
    case 'video':
      return { id: newBlockId(), type: 'video', mediaId: '', caption: '' };
    case 'document':
      return { id: newBlockId(), type: 'document', mediaId: '', caption: '' };
    case 'reference':
      return { id: newBlockId(), type: 'reference', targetDmc: '', label: '' };
    default:
      return { id: newBlockId(), type, text: '' };
  }
}

function TableBlockEditor({
  headers,
  rows,
  onChange,
}: {
  headers: string[];
  rows: string[][];
  onChange: (headers: string[], rows: string[][]) => void;
}) {
  const setHeader = (index: number, value: string) => {
    const next = headers.slice();
    next[index] = value;
    onChange(next, rows);
  };
  const setCell = (rowIndex: number, colIndex: number, value: string) => {
    const next = rows.map((row) => row.slice());
    while (next[rowIndex].length < headers.length) next[rowIndex].push('');
    next[rowIndex][colIndex] = value;
    onChange(headers, next);
  };
  const addColumn = () => onChange([...headers, `Column ${headers.length + 1}`], rows.map((row) => [...row, '']));
  const addRow = () => onChange(headers, [...rows, headers.map(() => '')]);
  const removeColumn = (index: number) => {
    if (headers.length <= 1) return;
    onChange(
      headers.filter((_, i) => i !== index),
      rows.map((row) => row.filter((_, i) => i !== index)),
    );
  };
  const removeRow = (index: number) => {
    if (rows.length <= 1) return;
    onChange(
      headers,
      rows.filter((_, i) => i !== index),
    );
  };
  const fieldRef = useRef<HTMLInputElement | null>(null);
  const [focus, setFocus] = useState<{ header: boolean; row: number; col: number } | null>(null);
  const focusedValue = focus
    ? focus.header
      ? (headers[focus.col] ?? '')
      : (rows[focus.row]?.[focus.col] ?? '')
    : '';
  const setFocused = (next: string) => {
    if (!focus) return;
    if (focus.header) setHeader(focus.col, next);
    else setCell(focus.row, focus.col, next);
  };

  return (
    <div className="space-y-2">
      <FormatBar value={focusedValue} onChange={setFocused} target={fieldRef} />
      <p className="text-[11px] text-slate-500">Click a cell, select the words, then choose a style.</p>
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-1 text-xs">
          <thead>
            <tr>
              {headers.map((header, index) => (
                <th key={index} className="min-w-[8rem] font-normal">
                  <div className="flex gap-1">
                    <input
                      className="input px-2 py-1"
                      value={header}
                      placeholder={`Column ${index + 1}`}
                      onFocus={(e) => {
                        fieldRef.current = e.currentTarget;
                        setFocus({ header: true, row: 0, col: index });
                      }}
                      onChange={(e) => setHeader(index, e.target.value)}
                    />
                    <button
                      className="btn-ghost px-1.5 py-1 text-slate-500"
                      title="Remove column"
                      onClick={() => removeColumn(index)}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {headers.map((_, colIndex) => (
                  <td key={colIndex}>
                    <input
                      className="input px-2 py-1"
                      value={row[colIndex] ?? ''}
                      onFocus={(e) => {
                        fieldRef.current = e.currentTarget;
                        setFocus({ header: false, row: rowIndex, col: colIndex });
                      }}
                      onChange={(e) => setCell(rowIndex, colIndex, e.target.value)}
                    />
                  </td>
                ))}
                <td className="w-8">
                  <button
                    className="btn-ghost px-1.5 py-1 text-slate-500"
                    title="Remove row"
                    onClick={() => removeRow(rowIndex)}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex gap-2">
        <button className="btn-ghost px-2 py-1 text-xs" onClick={addRow}>
          <Plus className="h-3 w-3" />
          Row
        </button>
        <button className="btn-ghost px-2 py-1 text-xs" onClick={addColumn}>
          <Plus className="h-3 w-3" />
          Column
        </button>
      </div>
    </div>
  );
}

export function ContentEditor({
  blocks,
  onChange,
  dataModuleId,
}: {
  blocks: ContentBlock[];
  onChange: (b: ContentBlock[]) => void;
  dataModuleId?: string;
}) {
  const [pickerFor, setPickerFor] = useState<number | null>(null);
  const [showPaste, setShowPaste] = useState(false);
  const [pasteText, setPasteText] = useState('');

  const update = (i: number, patch: Partial<ContentBlock>) => {
    const next = blocks.slice();
    next[i] = { ...next[i], ...patch } as ContentBlock;
    onChange(next);
  };
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= blocks.length) return;
    const next = blocks.slice();
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const remove = (i: number) => onChange(blocks.filter((_, idx) => idx !== i));
  const add = (type: string) => onChange([...blocks, makeBlock(type)]);
  const insertTemplate = (id: string) => {
    const template = CONTENT_TEMPLATES.find((item) => item.id === id);
    if (!template) return;
    onChange([...blocks, ...template.blocks()]);
  };
  const applyPaste = () => {
    const parsed = blocksFromPlainText(pasteText);
    if (!parsed.length) return;
    onChange([...blocks, ...parsed]);
    setPasteText('');
    setShowPaste(false);
  };

  return (
    <div className="space-y-3">
      {blocks.length === 0 && (
        <div className="rounded-lg border border-dashed border-white/15 bg-white/5 px-4 py-5 text-center">
          <p className="text-sm font-medium text-slate-200">This module has no content yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Insert a template, paste text, or add a block below.
          </p>
        </div>
      )}

      <div className="rounded-lg border border-white/10 bg-[var(--color-ink-850)] p-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Start from a template
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {CONTENT_TEMPLATES.filter((template) => template.id !== 'blank').map((template) => (
            <button
              key={template.id}
              className="btn-ghost px-2 py-1 text-xs"
              title={template.description}
              onClick={() => insertTemplate(template.id)}
            >
              <Plus className="h-3 w-3" />
              {template.label}
            </button>
          ))}
          <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setShowPaste((open) => !open)}>
            <ClipboardPaste className="h-3 w-3" />
            Paste text
          </button>
        </div>
        {showPaste && (
          <div className="mt-3 space-y-2">
            <textarea
              className="input h-36 resize-y font-mono text-xs"
              placeholder={'# Heading\n\nA paragraph.\n\nNOTE: something the technician should know\n\n- list item\n- list item\n\n1. First step\n  sub-step\n2. Second step\n\n| Parameter | Value |\n| --- | --- |\n| Pressure | 200 bar |'}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
            />
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] leading-relaxed text-slate-500">
                Blank line starts a new block. Use # headings, NOTE / CAUTION / WARNING, “- ” lists,
                numbered steps, and Markdown tables.
              </p>
              <button className="btn-primary shrink-0 px-3 py-1.5 text-xs" onClick={applyPaste}>
                Add blocks
              </button>
            </div>
          </div>
        )}
      </div>

      {blocks.map((b, i) => (
        <div key={b.id} className="rounded-lg border border-white/10 bg-[var(--color-ink-850)] p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              {b.type}
            </span>
            <div className="flex items-center gap-1">
              <button className="btn-ghost px-1.5 py-1" onClick={() => move(i, -1)} title="Move up">
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button className="btn-ghost px-1.5 py-1" onClick={() => move(i, 1)} title="Move down">
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                className="btn-ghost px-1.5 py-1 text-rose-300"
                onClick={() => remove(i)}
                title="Delete block"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {b.type === 'heading' && (
            <div className="space-y-2">
              <select
                className="input"
                value={String(b.level ?? 2)}
                onChange={(e) => update(i, { level: Number(e.target.value) })}
              >
                <option value={2}>Heading</option>
                <option value={3}>Subheading</option>
                <option value={4}>Small heading</option>
              </select>
              <FormattedText
                placeholder="Heading text"
                value={b.text ?? ''}
                onChange={(text) => update(i, { text })}
              />
            </div>
          )}

          {(b.type === 'paragraph' || b.type === 'note' || b.type === 'caution' || b.type === 'warning') && (
            <FormattedText
              multiline
              placeholder={`${b.type} text… Select words, then use the buttons for bold, size, or font.`}
              value={b.text ?? ''}
              onChange={(text) => update(i, { text })}
            />
          )}

          {b.type === 'list' && (
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-xs text-slate-400">
                <input
                  type="checkbox"
                  checked={b.ordered ?? false}
                  onChange={(e) => update(i, { ordered: e.target.checked })}
                />
                Numbered list
              </label>
              <FormattedText
                multiline
                className="input h-24 resize-y"
                placeholder="One item per line"
                value={(b.items ?? []).join('\n')}
                onChange={(text) => update(i, { items: text.split('\n') })}
              />
            </div>
          )}

          {b.type === 'procedure' && (
            <div className="space-y-2">
              <FormattedText
                multiline
                className="input h-32 resize-y"
                placeholder={'One step per line\n  Indent a sub-step with two spaces'}
                value={procedureToText(b.steps)}
                onChange={(text) => update(i, { steps: textToProcedure(text) })}
              />
              <p className="text-[11px] text-slate-500">Indent a line with two spaces to make it a sub-step.</p>
            </div>
          )}

          {b.type === 'table' && (
            <TableBlockEditor
              headers={b.headers ?? ['Column 1', 'Column 2']}
              rows={b.rows ?? [['', '']]}
              onChange={(headers, rows) => update(i, { headers, rows })}
            />
          )}

          {b.type === 'reference' && (
            <div className="grid gap-2 sm:grid-cols-2">
              <FormattedText
                placeholder="Link text"
                value={b.label ?? ''}
                onChange={(label) => update(i, { label })}
              />
              <input
                className="input font-mono"
                placeholder="Target data module code"
                value={b.targetDmc ?? ''}
                onChange={(e) => update(i, { targetDmc: e.target.value })}
              />
            </div>
          )}

          {b.type === 'figure' && (
            <div className="space-y-2">
              {b.url || b.mediaId ? (
                <div className="overflow-hidden rounded-lg border border-white/10">
                  {b.url ? (
                    <img src={assetUrl(b.url)} alt="" className="max-h-56 w-full object-contain bg-black/20" />
                  ) : (
                    <div className="grid h-32 place-items-center text-xs text-slate-500">
                      Drawing selected
                    </div>
                  )}
                </div>
              ) : null}
              <button className="btn-ghost text-xs" onClick={() => setPickerFor(i)}>
                <ImageIcon className="h-3.5 w-3.5" />
                {b.mediaId ? 'Change drawing' : 'Choose / upload drawing'}
              </button>
              <FormattedText
                placeholder="Caption"
                value={b.caption ?? ''}
                onChange={(caption) => update(i, { caption })}
              />
            </div>
          )}

          {(b.type === 'video' || b.type === 'document') && (
            <div className="space-y-2">
              {b.url && (
                <div className="truncate rounded-md bg-white/5 px-2 py-1 text-xs text-slate-400">
                  {b.type === 'video' ? '🎬 ' : '📄 '}
                  {b.name ?? b.url}
                </div>
              )}
              <button className="btn-ghost text-xs" onClick={() => setPickerFor(i)}>
                {b.type === 'video' ? (
                  <Film className="h-3.5 w-3.5" />
                ) : (
                  <FileText className="h-3.5 w-3.5" />
                )}
                {b.mediaId
                  ? 'Change file'
                  : b.type === 'video'
                    ? 'Choose / upload video'
                    : 'Choose / upload PDF'}
              </button>
              <FormattedText
                placeholder="Caption"
                value={b.caption ?? ''}
                onChange={(caption) => update(i, { caption })}
              />
            </div>
          )}
        </div>
      ))}

      {pickerFor !== null && (
        <MediaPicker
          open={pickerFor !== null}
          onClose={() => setPickerFor(null)}
          dataModuleId={dataModuleId}
          accept={
            blocks[pickerFor]?.type === 'video'
              ? 'video/*'
              : blocks[pickerFor]?.type === 'document'
                ? 'application/pdf'
                : 'image/*'
          }
          onSelect={(m) => {
            if (pickerFor !== null) {
              update(pickerFor, { mediaId: m.id, url: m.url, name: m.originalName });
            }
          }}
        />
      )}

      <div className="flex flex-wrap gap-1.5 rounded-lg border border-dashed border-white/10 p-2">
        <span className="px-1 py-1 text-xs text-slate-500">Add block:</span>
        {blockTypes.map((bt) => (
          <button key={bt.type} className="btn-ghost px-2 py-1 text-xs" onClick={() => add(bt.type)}>
            <Plus className="h-3 w-3" />
            {bt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
