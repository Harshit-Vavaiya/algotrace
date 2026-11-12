import React, { useEffect, useMemo, useState } from 'react';
import {
  GitBranch,
  MousePointer,
  PlusCircle,
  Share2,
  Sparkles,
  Trash2,
  Workflow,
} from 'lucide-react';
import { AuxInspector } from './components/AuxInspector';
import { type EditorMode, GraphCanvas } from './components/GraphCanvas';
import { PseudocodePanel } from './components/PseudocodePanel';
import { ScrubBar } from './components/ScrubBar';
import { PRESET_GRAPHS } from './engine/presets';
import { ALGORITHM_META } from './engine/pseudocode';
import { compileTrace } from './engine/traceRunner';
import type { AlgorithmId, Graph, GraphNode } from './engine/types';
import { stepForceLayout } from './layout/forceLayout';

function cloneGraph(g: Graph): Graph {
  return {
    directed: g.directed,
    nodes: g.nodes.map((n) => ({ ...n })),
    edges: g.edges.map((e) => ({ ...e })),
  };
}

export const App: React.FC = () => {
  const initialPreset = PRESET_GRAPHS[0];
  const [graph, setGraph] = useState<Graph>(() => cloneGraph(initialPreset.graph));
  const [algorithmId, setAlgorithmId] = useState<AlgorithmId>(initialPreset.recommendedAlgo);
  const [sourceId, setSourceId] = useState<string>(initialPreset.defaultSource);
  const [targetId, setTargetId] = useState<string>(initialPreset.defaultTarget);
  const [mode, setMode] = useState<EditorMode>('select');
  const [forceEnabled, setForceEnabled] = useState<boolean>(false);

  const [currentStep, setCurrentStep] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMs, setSpeedMs] = useState<number>(500);

  // Compile deterministic trace whenever graph or algorithm parameters change
  const traceResult = useMemo(
    () => compileTrace(graph, algorithmId, sourceId, targetId),
    [graph, algorithmId, sourceId, targetId]
  );

  const snapshots = traceResult.snapshots;
  const activeSnapshot = snapshots[currentStep] ?? null;

  // Reset step index if trace shrinks
  useEffect(() => {
    setCurrentStep(0);
    setIsPlaying(false);
  }, [graph, algorithmId, sourceId, targetId]);

  // Playback timer
  useEffect(() => {
    if (!isPlaying || snapshots.length === 0) return;
    if (currentStep >= snapshots.length - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setCurrentStep((prev) => Math.min(snapshots.length - 1, prev + 1));
    }, speedMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, currentStep, snapshots.length, speedMs]);

  // Live force-directed relaxation loop when enabled
  useEffect(() => {
    if (!forceEnabled) return;
    const interval = window.setInterval(() => {
      setGraph((prev) => ({
        ...prev,
        nodes: stepForceLayout(
          prev.nodes.map((n) => ({ ...n, pinned: false })),
          prev.edges,
          { width: 780, height: 480 }
        ),
      }));
    }, 30);
    return () => window.clearInterval(interval);
  }, [forceEnabled]);

  const handleSelectPreset = (presetId: string) => {
    const preset = PRESET_GRAPHS.find((p) => p.id === presetId);
    if (!preset) return;
    setForceEnabled(false);
    setGraph(cloneGraph(preset.graph));
    setAlgorithmId(preset.recommendedAlgo);
    setSourceId(preset.defaultSource);
    setTargetId(preset.defaultTarget);
  };

  const handleSelectAlgorithm = (nextAlgo: AlgorithmId) => {
    setAlgorithmId(nextAlgo);
    if (ALGORITHM_META[nextAlgo].requiresDirected && !graph.directed) {
      setGraph((prev) => ({ ...prev, directed: true }));
    }
  };

  const handleMoveNode = (id: string, x: number, y: number, pinned: boolean) => {
    setGraph((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => (n.id === id ? { ...n, x, y, pinned } : n)),
    }));
  };

  const handleAddNode = (x: number, y: number) => {
    setGraph((prev) => {
      const existingIds = new Set(prev.nodes.map((n) => n.id));
      let code = 65; // 'A'
      while (existingIds.has(String.fromCharCode(code)) && code < 90) code++;
      let label = String.fromCharCode(code);
      if (existingIds.has(label)) {
        label = `N${prev.nodes.length + 1}`;
      }
      return {
        ...prev,
        nodes: [...prev.nodes, { id: label, label, x, y, pinned: true }],
      };
    });
  };

  const handleAddEdge = (from: string, to: string) => {
    setGraph((prev) => {
      const duplicate = prev.edges.some(
        (e) =>
          (e.from === from && e.to === to) || (!prev.directed && e.from === to && e.to === from)
      );
      if (duplicate) return prev;
      return {
        ...prev,
        edges: [
          ...prev.edges,
          { id: `e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, from, to, weight: 4 },
        ],
      };
    });
  };

  const handleUpdateEdgeWeight = (edgeId: string, weight: number) => {
    setGraph((prev) => ({
      ...prev,
      edges: prev.edges.map((e) => (e.id === edgeId ? { ...e, weight } : e)),
    }));
  };

  const handleDeleteNode = (id: string) => {
    setGraph((prev) => {
      const remainingNodes = prev.nodes.filter((n) => n.id !== id);
      const remainingEdges = prev.edges.filter((e) => e.from !== id && e.to !== id);
      if (sourceId === id && remainingNodes.length > 0) setSourceId(remainingNodes[0].id);
      if (targetId === id && remainingNodes.length > 0) {
        setTargetId(remainingNodes[remainingNodes.length - 1].id);
      }
      return { ...prev, nodes: remainingNodes, edges: remainingEdges };
    });
  };

  const handleDeleteEdge = (id: string) => {
    setGraph((prev) => ({
      ...prev,
      edges: prev.edges.filter((e) => e.id !== id),
    }));
  };

  const handleRunForceBurst = () => {
    setGraph((prev) => {
      let nodes: GraphNode[] = prev.nodes.map((n) => ({ ...n, pinned: false }));
      for (let i = 0; i < 45; i++) {
        nodes = stepForceLayout(nodes, prev.edges, { width: 780, height: 480 });
      }
      return { ...prev, nodes: nodes.map((n) => ({ ...n, pinned: true })) };
    });
  };

  const meta = ALGORITHM_META[algorithmId];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/90 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-md bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
            <Workflow className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-slate-100">
              AlgoTrace <span className="text-cyan-400 font-mono font-normal">v1.0</span>
            </h1>
            <p className="text-[11px] text-slate-400">
              Deterministic Generator-Replay Graph Sandbox
            </p>
          </div>
        </div>

        {/* Algorithm & Preset Controls */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            aria-label="Preset Graph"
            onChange={(e) => handleSelectPreset(e.target.value)}
            defaultValue={initialPreset.id}
            className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-cyan-400"
          >
            {PRESET_GRAPHS.map((p) => (
              <option key={p.id} value={p.id}>
                Preset: {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Algorithm"
            value={algorithmId}
            onChange={(e) => handleSelectAlgorithm(e.target.value as AlgorithmId)}
            className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-cyan-300 font-medium focus:outline-none focus:border-cyan-400"
          >
            {Object.values(ALGORITHM_META).map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          {algorithmId !== 'tarjan' && (
            <>
              <div className="flex items-center gap-1 bg-slate-950 border border-slate-700 rounded px-2 py-1">
                <span className="text-slate-400 font-mono">Src:</span>
                <select
                  value={sourceId}
                  onChange={(e) => setSourceId(e.target.value)}
                  className="bg-transparent text-cyan-300 font-mono focus:outline-none"
                >
                  {graph.nodes.map((n) => (
                    <option key={n.id} value={n.id} className="bg-slate-900">
                      {n.label}
                    </option>
                  ))}
                </select>
              </div>

              {meta.requiresTarget && (
                <div className="flex items-center gap-1 bg-slate-950 border border-slate-700 rounded px-2 py-1">
                  <span className="text-slate-400 font-mono">Dst:</span>
                  <select
                    value={targetId}
                    onChange={(e) => setTargetId(e.target.value)}
                    className="bg-transparent text-purple-300 font-mono focus:outline-none"
                  >
                    {graph.nodes.map((n) => (
                      <option key={n.id} value={n.id} className="bg-slate-900">
                        {n.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          )}

          <button
            onClick={() =>
              setGraph((prev) => ({
                ...prev,
                directed: meta.requiresDirected ? true : !prev.directed,
              }))
            }
            disabled={meta.requiresDirected}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded border font-mono ${
              graph.directed
                ? 'bg-purple-950/50 border-purple-700/60 text-purple-200'
                : 'bg-slate-950 border-slate-700 text-slate-300'
            } disabled:opacity-60`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            {graph.directed ? 'Directed' : 'Undirected'}
          </button>
        </div>
      </header>

      {/* Main Split View */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 p-3 min-h-0">
        {/* Left: Graph Editor + Scrub Bar */}
        <section className="lg:col-span-8 flex flex-col gap-3 min-h-[540px]">
          {/* Editor Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/70 border border-slate-800 rounded-lg px-3 py-2">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'select', label: 'Select / Drag', icon: MousePointer },
                  { id: 'add-node', label: 'Add Node', icon: PlusCircle },
                  { id: 'add-edge', label: 'Add Edge', icon: Share2 },
                  { id: 'delete', label: 'Delete', icon: Trash2 },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setMode(id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                    mode === id
                      ? 'bg-cyan-600 text-white'
                      : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleRunForceBurst}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs bg-slate-800 hover:bg-slate-700 text-slate-200"
                title="Run 45 iterations of Fruchterman-Reingold force layout"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Auto-Layout
              </button>
              <button
                onClick={() => setForceEnabled((f) => !f)}
                className={`px-2.5 py-1 rounded text-xs font-mono border ${
                  forceEnabled
                    ? 'bg-amber-950/60 border-amber-600/60 text-amber-200'
                    : 'bg-slate-950 border-slate-700 text-slate-400'
                }`}
              >
                Physics: {forceEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {traceResult.error && (
            <div className="px-3 py-2 rounded bg-red-950/60 border border-red-700 text-red-200 text-xs font-mono">
              Error: {traceResult.error}
            </div>
          )}

          <div className="flex-1 min-h-[380px]">
            <GraphCanvas
              graph={graph}
              snapshot={activeSnapshot}
              algorithmId={algorithmId}
              sourceId={sourceId}
              targetId={targetId}
              mode={mode}
              onMoveNode={handleMoveNode}
              onAddNode={handleAddNode}
              onAddEdge={handleAddEdge}
              onUpdateEdgeWeight={handleUpdateEdgeWeight}
              onDeleteNode={handleDeleteNode}
              onDeleteEdge={handleDeleteEdge}
            />
          </div>

          <ScrubBar
            currentStep={currentStep}
            totalSteps={snapshots.length}
            isPlaying={isPlaying}
            speedMs={speedMs}
            description={activeSnapshot?.description ?? meta.description}
            onScrub={(step) => {
              setIsPlaying(false);
              setCurrentStep(step);
            }}
            onTogglePlay={() => {
              if (currentStep >= snapshots.length - 1) {
                setCurrentStep(0);
              }
              setIsPlaying((p) => !p);
            }}
            onSpeedChange={setSpeedMs}
            onReset={() => {
              setIsPlaying(false);
              setCurrentStep(0);
            }}
          />
        </section>

        {/* Right: Synchronized Pseudocode + Live Aux Inspector */}
        <aside className="lg:col-span-4 flex flex-col gap-3 min-h-[540px]">
          <PseudocodePanel
            algorithmId={algorithmId}
            activeLine={activeSnapshot?.lineNumber ?? null}
          />
          <AuxInspector snapshot={activeSnapshot} />
        </aside>
      </main>
    </div>
  );
};

export default App;
