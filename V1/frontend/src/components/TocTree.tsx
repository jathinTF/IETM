import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import clsx from 'clsx';
import { TocNode } from '../lib/api';
import { TypeIcon } from '../lib/ui';

function TocItem({
  node,
  depth,
  activeId,
  onSelect,
}: {
  node: TocNode;
  depth: number;
  activeId?: string;
  onSelect: (node: TocNode) => void;
}) {
  const [open, setOpen] = useState(true);
  const hasChildren = node.children?.length > 0;
  const isActive = node.id === activeId;

  return (
    <div>
      <button
        type="button"
        className={clsx(
          'group flex w-full cursor-pointer items-center gap-1.5 rounded-md py-1.5 pr-2 text-left text-[0.8125rem] leading-5 transition-colors',
          isActive
            ? 'bg-sky-50 font-medium text-sky-800'
            : 'text-slate-700 hover:bg-slate-100',
        )}
        style={{ paddingLeft: `${depth * 14 + 6}px` }}
        onClick={() => {
          if (node.type === 'CONTAINER' && hasChildren) setOpen((o) => !o);
          else onSelect(node);
        }}
      >
        {hasChildren ? (
          <span
            onClick={(e) => {
              e.stopPropagation();
              setOpen((o) => !o);
            }}
            className="shrink-0 text-slate-500"
          >
            <ChevronRight
              className={clsx('h-3.5 w-3.5 transition-transform', open && 'rotate-90')}
            />
          </span>
        ) : (
          <span className="w-3.5 shrink-0" />
        )}
        <TypeIcon type={node.type} className="h-3.5 w-3.5 shrink-0" />
        <span
          className={clsx(
            'truncate',
            isActive ? 'font-medium text-sky-900' : 'text-slate-700',
            node.type === 'CONTAINER' && !isActive && 'font-medium text-slate-900',
          )}
        >
          {node.title}
        </span>
      </button>
      {hasChildren && open && (
        <div>
          {node.children.map((c) => (
            <TocItem
              key={c.id}
              node={c}
              depth={depth + 1}
              activeId={activeId}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function TocTree({
  nodes,
  activeId,
  onSelect,
}: {
  nodes: TocNode[];
  activeId?: string;
  onSelect: (node: TocNode) => void;
}) {
  return (
    <div className="space-y-0.5">
      {nodes.map((n) => (
        <TocItem key={n.id} node={n} depth={0} activeId={activeId} onSelect={onSelect} />
      ))}
    </div>
  );
}
