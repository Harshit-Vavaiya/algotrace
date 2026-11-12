import React from 'react';
import type { ExecutionSnapshot } from '../engine/types';

interface AuxInspectorProps {
  snapshot: ExecutionSnapshot | null;
}

export const AuxInspector: React.FC<AuxInspectorProps> = ({ snapshot }) => {
  if (!snapshot) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-900/70 border border-slate-800 rounded-lg p-4 text-xs text-slate-500 font-mono">
        Click &quot;Compile Trace&quot; or scrub to inspect live auxiliary state.
      </div>
    );
  }

  const { auxState } = snapshot;

  return (
    <div className="flex-1 flex flex-col bg-slate-900/70 border border-slate-800 rounded-lg overflow-hidden min-h-0">
      <div className="flex items-center justify-between px-3 py-2 bg-slate-900 border-b border-slate-800">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
          {auxState.kind === 'dijkstra' && 'Priority Queue & Distances'}
          {auxState.kind === 'astar' && 'Open Set & f(n) = g(n) + h(n)'}
          {auxState.kind === 'tarjan' && 'DFS Stack, Lowlink & SCCs'}
          {auxState.kind === 'edmonds-karp' && 'Residual Network & Max-Flow'}
        </span>
        <span className="text-[11px] font-mono text-slate-400">
          Step #{snapshot.stepIndex}
        </span>
      </div>

      <div className="p-3 overflow-y-auto space-y-3 text-xs font-mono flex-1">
        {auxState.kind === 'dijkstra' && (
          <>
            <div>
              <div className="text-[11px] text-slate-400 mb-1.5">Min-Priority Queue ({auxState.queue.length})</div>
              {auxState.queue.length === 0 ? (
                <div className="text-slate-600 italic">Empty</div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {[...auxState.queue]
                    .sort((a, b) => a.priority - b.priority)
                    .map((item, i) => (
                      <span
                        key={`${item.nodeId}-${i}`}
                        className="px-2 py-1 rounded bg-amber-950/60 border border-amber-700/50 text-amber-200"
                      >
                        {item.nodeId}: {item.priority}
                      </span>
                    ))}
                </div>
              )}
            </div>
            <div>
              <div className="text-[11px] text-slate-400 mb-1.5">Distance Table</div>
              <div className="grid grid-cols-3 gap-1.5">
                {Object.entries(snapshot.distances).map(([id, d]) => (
                  <div
                    key={id}
                    className={`flex justify-between px-2 py-1 rounded border ${
                      snapshot.visited.includes(id)
                        ? 'bg-emerald-950/40 border-emerald-800/50 text-emerald-200'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    <span>{id}</span>
                    <span>{d === Infinity ? '∞' : d}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {auxState.kind === 'astar' && (
          <>
            <div>
              <div className="text-[11px] text-slate-400 mb-1.5">Open Set PQ ({auxState.queue.length})</div>
              {auxState.queue.length === 0 ? (
                <div className="text-slate-600 italic">Empty</div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {[...auxState.queue]
                    .sort((a, b) => a.priority - b.priority)
                    .map((item, i) => (
                      <span
                        key={`${item.nodeId}-${i}`}
                        className="px-2 py-1 rounded bg-amber-950/60 border border-amber-700/50 text-amber-200"
                      >
                        {item.nodeId}: f={item.priority}
                      </span>
                    ))}
                </div>
              )}
            </div>
            <div>
              <div className="text-[11px] text-slate-400 mb-1.5">f = g + h Breakdown</div>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-slate-500 border-b border-slate-800">
                    <th className="py-1">Node</th>
                    <th className="py-1">g(n)</th>
                    <th className="py-1">h(n)</th>
                    <th className="py-1">f(n)</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.keys(auxState.gScores).map((id) => (
                    <tr key={id} className="border-b border-slate-800/50">
                      <td className="py-1 text-slate-200">{id}</td>
                      <td className="py-1 text-cyan-300">
                        {auxState.gScores[id] === Infinity ? '∞' : auxState.gScores[id]}
                      </td>
                      <td className="py-1 text-purple-300">{auxState.hScores[id]}</td>
                      <td className="py-1 text-amber-300">
                        {auxState.fScores[id] === Infinity ? '∞' : auxState.fScores[id]}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {auxState.kind === 'tarjan' && (
          <>
            <div>
              <div className="text-[11px] text-slate-400 mb-1.5">
                Active DFS Stack ({auxState.stack.length})
              </div>
              {auxState.stack.length === 0 ? (
                <div className="text-slate-600 italic">Empty</div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {auxState.stack.map((id, idx) => (
                    <span
                      key={`${id}-${idx}`}
                      className="px-2 py-1 rounded bg-purple-950/60 border border-purple-700/50 text-purple-200"
                    >
                      {id}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div>
              <div className="text-[11px] text-slate-400 mb-1.5">
                Discovered SCCs ({auxState.sccs.length})
              </div>
              {auxState.sccs.length === 0 ? (
                <div className="text-slate-600 italic">None emitted yet</div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {auxState.sccs.map((comp, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-1 rounded bg-emerald-950/60 border border-emerald-700/50 text-emerald-200"
                    >
                      #{idx + 1}: {'{'}{comp.join(', ')}{'}'}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div>
              <div className="text-[11px] text-slate-400 mb-1.5">disc / lowlink Table</div>
              <div className="grid grid-cols-2 gap-1.5">
                {Object.keys(auxState.disc).map((id) => (
                  <div
                    key={id}
                    className="flex justify-between px-2 py-1 rounded bg-slate-950 border border-slate-800"
                  >
                    <span className="text-slate-200">{id}</span>
                    <span className="text-cyan-300">
                      disc={auxState.disc[id]}, low={auxState.low[id]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {auxState.kind === 'edmonds-karp' && (
          <>
            <div className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded px-3 py-2">
              <div>
                <div className="text-[10px] text-slate-500 uppercase">Total Max-Flow</div>
                <div className="text-lg font-bold text-emerald-400">{auxState.maxFlow}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-slate-500 uppercase">Bottleneck Δ</div>
                <div className="text-sm font-bold text-amber-300">
                  {auxState.bottleneck !== null ? auxState.bottleneck : '—'}
                </div>
              </div>
            </div>

            {auxState.augmentingPath.length > 0 && (
              <div>
                <div className="text-[11px] text-slate-400 mb-1">Augmenting Path</div>
                <div className="px-2.5 py-1.5 rounded bg-amber-950/40 border border-amber-700/40 text-amber-200">
                  {auxState.augmentingPath.join(' → ')}
                </div>
              </div>
            )}

            <div>
              <div className="text-[11px] text-slate-400 mb-1.5">Residual Edges (flow / cap | res)</div>
              <div className="space-y-1">
                {auxState.residualEdges.map((re, idx) => (
                  <div
                    key={`${re.from}-${re.to}-${idx}`}
                    className="flex justify-between items-center px-2 py-1 rounded bg-slate-950 border border-slate-800"
                  >
                    <span className="text-slate-200">
                      {re.from} → {re.to}
                    </span>
                    <span className={re.flow > 0 ? 'text-cyan-300' : 'text-slate-400'}>
                      {re.flow}/{re.capacity} <span className="text-slate-500">| res={re.residual}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
