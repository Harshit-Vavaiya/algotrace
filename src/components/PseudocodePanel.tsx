import React from 'react';
import { ALGORITHM_META, PSEUDOCODE } from '../engine/pseudocode';
import type { AlgorithmId } from '../engine/types';

interface PseudocodePanelProps {
  algorithmId: AlgorithmId;
  activeLine: number | null;
}

export const PseudocodePanel: React.FC<PseudocodePanelProps> = ({ algorithmId, activeLine }) => {
  const lines = PSEUDOCODE[algorithmId];
  const meta = ALGORITHM_META[algorithmId];

  return (
    <div className="flex flex-col bg-slate-900/70 border border-slate-800 rounded-lg overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-slate-900 border-b border-slate-800">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
          Pseudocode
        </span>
        <span className="text-[11px] font-mono text-cyan-400 bg-cyan-950/60 border border-cyan-800/50 px-2 py-0.5 rounded">
          {meta.complexity}
        </span>
      </div>
      <div className="p-2 overflow-y-auto font-mono text-xs leading-5">
        {lines.map((line, idx) => {
          const lineNum = idx + 1;
          const isActive = activeLine === lineNum;
          return (
            <div
              key={lineNum}
              className={`flex items-start gap-2.5 px-2 py-0.5 rounded transition-colors ${
                isActive
                  ? 'bg-cyan-500/20 text-cyan-100 border-l-2 border-cyan-400'
                  : 'text-slate-400 hover:bg-slate-800/40'
              }`}
            >
              <span className="w-4 text-right text-[10px] text-slate-600 select-none pt-0.5">
                {lineNum}
              </span>
              <pre className="whitespace-pre-wrap break-words font-mono">{line}</pre>
            </div>
          );
        })}
      </div>
    </div>
  );
};
