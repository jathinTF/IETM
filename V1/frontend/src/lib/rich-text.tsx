import { ReactNode, Ref, useRef } from 'react';
import { Bold, Italic, Underline } from 'lucide-react';

const MARK_SOURCE = '\\{(\\/?)(b|i|u|size|font)(?::([a-z]+))?\\}';

function markPattern() {
  return new RegExp(MARK_SOURCE, 'g');
}

export function stripInlineMarks(text: string): string {
  return text.replace(markPattern(), '');
}

type Frame = { kind: string; arg?: string; children: (string | Frame)[] };

function elementFor(frame: Frame, key: string): ReactNode {
  const kids = frame.children.map((child, index) =>
    typeof child === 'string' ? child : elementFor(child, `${key}-${index}`),
  );
  if (frame.kind === 'root') return kids;
  if (frame.kind === 'br') return <br key={key} />;
  if (frame.kind === 'b') return <strong key={key}>{kids}</strong>;
  if (frame.kind === 'i') return <em key={key}>{kids}</em>;
  if (frame.kind === 'u') return <u key={key}>{kids}</u>;
  if (frame.kind === 'size') {
    const cls = frame.arg === 'sm' ? 'text-[0.875em]' : frame.arg === 'lg' ? 'text-[1.2em]' : undefined;
    return (
      <span key={key} className={cls}>
        {kids}
      </span>
    );
  }
  if (frame.kind === 'font') {
    const cls = frame.arg === 'sans' ? 'font-sans' : frame.arg === 'serif' ? 'font-serif' : undefined;
    return (
      <span key={key} className={cls}>
        {kids}
      </span>
    );
  }
  return <span key={key}>{kids}</span>;
}

/** Render the small mark-up authors insert from the formatting bar. Unknown text stays as text. */
export function RichText({ text }: { text?: string | null }) {
  if (!text) return null;
  const root: Frame = { kind: 'root', children: [] };
  const stack: Frame[] = [root];
  const pattern = markPattern();
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (match.index > last) {
      stack[stack.length - 1].children.push(text.slice(last, match.index));
    }
    const closing = match[1] === '/';
    const kind = match[2];
    const arg = match[3];
    if (!closing) {
      stack.push({ kind, arg, children: [] });
    } else {
      const extras: Frame[] = [];
      while (stack.length > 1 && stack[stack.length - 1].kind !== kind) {
        extras.unshift(stack.pop()!);
      }
      if (stack.length === 1) {
        stack[0].children.push(match[0]);
        for (const extra of extras) stack.push(extra);
      } else {
        const frame = stack.pop()!;
        for (const extra of extras) frame.children.push(extra);
        stack[stack.length - 1].children.push(frame);
      }
    }
    last = pattern.lastIndex;
  }
  if (last < text.length) stack[stack.length - 1].children.push(text.slice(last));
  while (stack.length > 1) {
    const frame = stack.pop()!;
    stack[stack.length - 1].children.push(frame);
  }
  const withBreaks = splitLines(root);
  return <>{elementFor(withBreaks, 't')}</>;
}

function splitLines(frame: Frame): Frame {
  return {
    ...frame,
    children: frame.children.flatMap((child) => {
      if (typeof child !== 'string') return [splitLines(child)];
      const lines = child.split('\n');
      const out: (string | Frame)[] = [];
      lines.forEach((line, index) => {
        if (index > 0) out.push({ kind: 'br', children: [] });
        if (line) out.push(line);
      });
      return out;
    }),
  };
}

export function wrapSelection(
  value: string,
  start: number,
  end: number,
  open: string,
  close: string,
): { next: string; from: number; to: number } {
  const selected = start === end ? 'text' : value.slice(start, end);
  const next = value.slice(0, start) + open + selected + close + value.slice(end);
  const from = start + open.length;
  return { next, from, to: from + selected.length };
}

const actions: { label: string; title: string; open: string; close: string; icon?: typeof Bold }[] = [
  { label: 'B', title: 'Bold', open: '{b}', close: '{/b}', icon: Bold },
  { label: 'I', title: 'Italic', open: '{i}', close: '{/i}', icon: Italic },
  { label: 'U', title: 'Underline', open: '{u}', close: '{/u}', icon: Underline },
  { label: 'S', title: 'Smaller text', open: '{size:sm}', close: '{/size}' },
  { label: 'L', title: 'Larger text', open: '{size:lg}', close: '{/size}' },
  { label: 'Sans', title: 'Sans-serif font', open: '{font:sans}', close: '{/font}' },
  { label: 'Serif', title: 'Serif font', open: '{font:serif}', close: '{/font}' },
];

export function FormatBar({
  value,
  onChange,
  target,
}: {
  value: string;
  onChange: (next: string) => void;
  target: { current: HTMLInputElement | HTMLTextAreaElement | null };
}) {
  const apply = (open: string, close: string) => {
    const el = target.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const { next, from, to } = wrapSelection(value, start, end, open, close);
    onChange(next);
    requestAnimationFrame(() => {
      const node = target.current;
      if (!node) return;
      node.focus();
      node.setSelectionRange(from, to);
    });
  };

  return (
    <div className="mb-1 flex flex-wrap items-center gap-1">
      {actions.map((action) => {
        const Icon = action.icon;
        return (
          <button
            key={action.title}
            type="button"
            title={action.title}
            className="btn-ghost px-1.5 py-0.5 text-[11px] font-semibold"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => apply(action.open, action.close)}
          >
            {Icon ? <Icon className="h-3.5 w-3.5" /> : action.label}
          </button>
        );
      })}
    </div>
  );
}

export function FormattedText({
  value,
  onChange,
  multiline,
  placeholder,
  className,
}: {
  value: string;
  onChange: (next: string) => void;
  multiline?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const ref = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  return (
    <div>
      <FormatBar value={value} onChange={onChange} target={ref} />
      {multiline ? (
        <textarea
          ref={ref as Ref<HTMLTextAreaElement>}
          className={className ?? 'input h-20 resize-y'}
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <input
          ref={ref as Ref<HTMLInputElement>}
          className={className ?? 'input'}
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </div>
  );
}
