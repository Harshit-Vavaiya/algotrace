import React, { useMemo, useRef, useState } from 'react';
import type { AlgorithmId, ExecutionSnapshot, Graph, GraphEdge, GraphNode } from '../engine/types';

export type EditorMode = 'select' | 'add-node' | 'add-edge' | 'delete';

interface GraphCanvasProps {
  graph: Graph;
  snapshot: ExecutionSnapshot | null;
  algorithmId: AlgorithmId;
  sourceId: string;
  targetId: string;
  mode: EditorMode;
  width?: number;
  height?: number;
  onMoveNode: (id: string, x: number, y: number, pinned: boolean) => void;
  onAddNode: (x: number, y: number) => void;
  onAddEdge: (from: string, to: string) => void;
  onUpdateEdgeWeight: (edgeId: string, weight: number) => void;
  onDeleteNode: (id: string) => void;
  onDeleteEdge: (id: string) => void;
}

const SCC_PALETTE = [
  '#06b6d4', // cyan-500
  '#a855f7', // purple-500
  '#f59e0b', // amber-500
  '#10b981', // emerald-500
  '#ec4899', // pink-500
  '#3b82f6', // blue-500
];

export const GraphCanvas: React.FC<GraphCanvasProps> = ({
  graph,
  snapshot,
  algorithmId,
  sourceId,
  targetId,
  mode,
  width = 780,
  height = 480,
  onMoveNode,
  onAddNode,
  onAddEdge,
  onUpdateEdgeWeight,
  onDeleteNode,
  onDeleteEdge,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [edgeStartId, setEdgeStartId] = useState<string | null>(null);
  const [editingEdge, setEditingEdge] = useState<{ id: string; value: string } | null>(null);

  const nodeMap = useMemo(() => {
    const map: Record<string, GraphNode> = {};
    for (const n of graph.nodes) map[n.id] = n;
    return map;
  }, [graph.nodes]);

  // Detect bidirectional edges so we curve them apart
  const bidirectionalSet = useMemo(() => {
    const set = new Set<string>();
    const pairs = new Set(graph.edges.map((e) => `${e.from}->${e.to}`));
    for (const e of graph.edges) {
      if (pairs.has(`${e.to}->${e.from}`)) {
        set.add(e.id);
      }
    }
    return set;
  }, [graph.edges]);

  // Map node -> SCC index for Tarjan coloring
  const sccColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    if (snapshot?.auxState.kind === 'tarjan') {
      snapshot.auxState.sccs.forEach((comp, idx) => {
        const color = SCC_PALETTE[idx % SCC_PALETTE.length];
        for (const id of comp) map[id] = color;
      });
    }
    return map;
  }, [snapshot]);

  // Residual edge lookup for Edmonds-Karp
  const residualMap = useMemo(() => {
    const map: Record<string, { flow: number; capacity: number }> = {};
    if (snapshot?.auxState.kind === 'edmonds-karp') {
      for (const re of snapshot.auxState.residualEdges) {
        map[`${re.from}->${re.to}`] = { flow: re.flow, capacity: re.capacity };
      }
    }
    return map;
  }, [snapshot]);

  const highlightedEdgeSet = useMemo(() => {
    const set = new Set<string>();
    if (!snapshot || snapshot.highlightedPath.length < 2) return set;
    for (let i = 0; i < snapshot.highlightedPath.length - 1; i++) {
      const u = snapshot.highlightedPath[i];
      const v = snapshot.highlightedPath[i + 1];
      set.add(`${u}->${v}`);
      if (!graph.directed) set.add(`${v}->${u}`);
    }
    return set;
  }, [snapshot, graph.directed]);

  const getSvgCoords = (e: React.MouseEvent<SVGSVGElement>): { x: number; y: number } => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const scaleX = width / rect.width;
    const scaleY = height / rect.height;
    return {
      x: Math.round((e.clientX - rect.left) * scaleX),
      y: Math.round((e.clientY - rect.top) * scaleY),
    };
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (mode === 'add-node' && e.target === svgRef.current) {
      const { x, y } = getSvgCoords(e);
      onAddNode(x, y);
    } else if (mode !== 'add-edge') {
      setEdgeStartId(null);
    }
  };

  const handleSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!draggingId) return;
    const { x, y } = getSvgCoords(e);
    const clampedX = Math.max(28, Math.min(width - 28, x));
    const clampedY = Math.max(28, Math.min(height - 28, y));
    onMoveNode(draggingId, clampedX, clampedY, true);
  };

  const handleSvgMouseUp = () => {
    setDraggingId(null);
  };

  const handleNodeMouseDown = (e: React.MouseEvent, nodeId: string) => {
    e.stopPropagation();
    if (mode === 'select') {
      setDraggingId(nodeId);
    } else if (mode === 'add-edge') {
      if (!edgeStartId) {
        setEdgeStartId(nodeId);
      } else if (edgeStartId !== nodeId) {
        onAddEdge(edgeStartId, nodeId);
        setEdgeStartId(null);
      } else {
        setEdgeStartId(null);
      }
    } else if (mode === 'delete') {
      onDeleteNode(nodeId);
    }
  };

  const handleEdgeClick = (e: React.MouseEvent, edge: GraphEdge) => {
    e.stopPropagation();
    if (mode === 'delete') {
      onDeleteEdge(edge.id);
    } else if (mode === 'select') {
      setEditingEdge({ id: edge.id, value: String(edge.weight) });
    }
  };

  const commitEdgeWeight = () => {
    if (!editingEdge) return;
    const parsed = Number(editingEdge.value);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      onUpdateEdgeWeight(editingEdge.id, parsed);
    }
    setEditingEdge(null);
  };

  const isEdgeActive = (e: GraphEdge): boolean => {
    if (!snapshot?.activeEdge) return false;
    const { from, to } = snapshot.activeEdge;
    if (e.from === from && e.to === to) return true;
    if (!graph.directed && e.from === to && e.to === from) return true;
    return false;
  };

  return (
    <div className="relative w-full h-full bg-slate-950 rounded-lg border border-slate-800 overflow-hidden select-none">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className={`w-full h-full ${
          mode === 'add-node' ? 'cursor-crosshair' : mode === 'delete' ? 'cursor-not-allowed' : 'cursor-default'
        }`}
        onClick={handleSvgClick}
        onMouseMove={handleSvgMouseMove}
        onMouseUp={handleSvgMouseUp}
        onMouseLeave={handleSvgMouseUp}
      >
        <defs>
          <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#1e293b" strokeWidth="0.6" />
          </pattern>
          <marker id="arrow-default" viewBox="0 0 10 10" refX="26" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#64748b" />
          </marker>
          <marker id="arrow-active" viewBox="0 0 10 10" refX="26" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#22d3ee" />
          </marker>
          <marker id="arrow-path" viewBox="0 0 10 10" refX="26" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#f59e0b" />
          </marker>
        </defs>

        <rect width={width} height={height} fill="url(#grid)" />

        {/* Edges */}
        {graph.edges.map((edge) => {
          const from = nodeMap[edge.from];
          const to = nodeMap[edge.to];
          if (!from || !to) return null;

          const active = isEdgeActive(edge);
          const onPath = highlightedEdgeSet.has(`${edge.from}->${edge.to}`);
          const isCurved = bidirectionalSet.has(edge.id);

          const dx = to.x - from.x;
          const dy = to.y - from.y;
          const len = Math.max(Math.hypot(dx, dy), 1);
          const nx = -dy / len;
          const ny = dx / len;
          const curveOffset = isCurved ? 26 : 0;

          const ctrlX = (from.x + to.x) / 2 + nx * curveOffset;
          const ctrlY = (from.y + to.y) / 2 + ny * curveOffset;

          const labelX = isCurved ? (from.x + 2 * ctrlX + to.x) / 4 : (from.x + to.x) / 2;
          const labelY = isCurved ? (from.y + 2 * ctrlY + to.y) / 4 : (from.y + to.y) / 2;

          const strokeColor = active ? '#22d3ee' : onPath ? '#f59e0b' : '#475569';
          const strokeWidth = active || onPath ? 3 : 2;
          const markerEnd = graph.directed
            ? active
              ? 'url(#arrow-active)'
              : onPath
              ? 'url(#arrow-path)'
              : 'url(#arrow-default)'
            : undefined;

          const res = residualMap[`${edge.from}->${edge.to}`];
          const labelText =
            algorithmId === 'edmonds-karp' && res
              ? `${res.flow}/${res.capacity}`
              : algorithmId === 'tarjan'
              ? ''
              : String(edge.weight);

          return (
            <g key={edge.id} onClick={(e) => handleEdgeClick(e, edge)} className="cursor-pointer group">
              <path
                d={
                  isCurved
                    ? `M ${from.x} ${from.y} Q ${ctrlX} ${ctrlY} ${to.x} ${to.y}`
                    : `M ${from.x} ${from.y} L ${to.x} ${to.y}`
                }
                fill="none"
                stroke="transparent"
                strokeWidth={14}
              />
              <path
                d={
                  isCurved
                    ? `M ${from.x} ${from.y} Q ${ctrlX} ${ctrlY} ${to.x} ${to.y}`
                    : `M ${from.x} ${from.y} L ${to.x} ${to.y}`
                }
                fill="none"
                stroke={strokeColor}
                strokeWidth={strokeWidth}
                markerEnd={markerEnd}
                className="transition-colors duration-150 group-hover:stroke-cyan-400"
              />
              {labelText !== '' && (
                <g transform={`translate(${labelX}, ${labelY})`}>
                  <rect
                    x={-18}
                    y={-10}
                    width={36}
                    height={20}
                    rx={5}
                    fill="#0f172a"
                    stroke={active ? '#22d3ee' : onPath ? '#f59e0b' : '#334155'}
                    strokeWidth={1}
                  />
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="text-[11px] font-mono fill-slate-200 pointer-events-none"
                  >
                    {labelText}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Nodes */}
        {graph.nodes.map((node) => {
          const isVisited = snapshot?.visited.includes(node.id) ?? false;
          const isFrontier = snapshot?.frontier.includes(node.id) ?? false;
          const isActive = snapshot?.activeNode === node.id;
          const isOnPath = snapshot?.highlightedPath.includes(node.id) ?? false;
          const isEdgeOrigin = edgeStartId === node.id;
          const sccColor = sccColorMap[node.id];

          let fill = '#1e293b';
          let stroke = '#64748b';
          if (sccColor) {
            fill = '#0f172a';
            stroke = sccColor;
          } else if (isActive) {
            fill = '#0891b2';
            stroke = '#22d3ee';
          } else if (isOnPath) {
            fill = '#78350f';
            stroke = '#f59e0b';
          } else if (isVisited) {
            fill = '#064e3b';
            stroke = '#10b981';
          } else if (isFrontier) {
            fill = '#451a03';
            stroke = '#f59e0b';
          }

          if (isEdgeOrigin) {
            stroke = '#a855f7';
          }

          const distVal = snapshot?.distances[node.id];
          const showDist =
            snapshot &&
            (algorithmId === 'dijkstra' || algorithmId === 'astar') &&
            distVal !== undefined;

          const isSource = node.id === sourceId && algorithmId !== 'tarjan';
          const isTarget = node.id === targetId && algorithmId !== 'tarjan' && targetId !== '';

          return (
            <g
              key={node.id}
              transform={`translate(${node.x}, ${node.y})`}
              onMouseDown={(e) => handleNodeMouseDown(e, node.id)}
              className="cursor-pointer"
            >
              {isActive && (
                <circle r={27} fill="none" stroke="#22d3ee" strokeWidth={2} strokeOpacity={0.5} />
              )}
              <circle
                r={21}
                fill={fill}
                stroke={stroke}
                strokeWidth={sccColor || isActive || isOnPath ? 3 : 2}
                className="transition-colors duration-150"
              />
              <text
                textAnchor="middle"
                dominantBaseline="central"
                className="text-xs font-bold font-mono fill-slate-100 pointer-events-none"
              >
                {node.label}
              </text>

              {/* Source / Target role tag */}
              {(isSource || isTarget) && (
                <g transform="translate(0, -29)">
                  <rect
                    x={-16}
                    y={-8}
                    width={32}
                    height={15}
                    rx={4}
                    fill={isSource ? '#0e7490' : '#9333ea'}
                  />
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="text-[9px] font-bold font-mono fill-white pointer-events-none"
                  >
                    {isSource ? 'SRC' : 'DST'}
                  </text>
                </g>
              )}

              {/* Distance / Lowlink badge */}
              {showDist && (
                <text
                  y={32}
                  textAnchor="middle"
                  className="text-[10px] font-mono fill-cyan-300 pointer-events-none"
                >
                  {distVal === Infinity ? '∞' : `d=${distVal}`}
                </text>
              )}
              {snapshot?.auxState.kind === 'tarjan' &&
                snapshot.auxState.disc[node.id] !== undefined && (
                  <text
                    y={32}
                    textAnchor="middle"
                    className="text-[10px] font-mono fill-purple-300 pointer-events-none"
                  >
                    {`${snapshot.auxState.disc[node.id]}/${snapshot.auxState.low[node.id]}`}
                  </text>
                )}
            </g>
          );
        })}
      </svg>

      {/* Inline edge weight editor overlay */}
      {editingEdge && (
        <div className="absolute bottom-3 left-3 flex items-center gap-2 bg-slate-900/95 border border-slate-700 px-3 py-2 rounded-md shadow-xl">
          <span className="text-xs text-slate-300 font-mono">
            {algorithmId === 'edmonds-karp' ? 'Capacity:' : 'Weight:'}
          </span>
          <input
            type="number"
            min={0}
            value={editingEdge.value}
            autoFocus
            onChange={(e) => setEditingEdge({ ...editingEdge, value: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitEdgeWeight();
              if (e.key === 'Escape') setEditingEdge(null);
            }}
            className="w-16 bg-slate-950 border border-slate-600 rounded px-2 py-0.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
          />
          <button
            onClick={commitEdgeWeight}
            className="px-2 py-0.5 text-xs bg-cyan-600 hover:bg-cyan-500 text-white rounded"
          >
            Save
          </button>
          <button
            onClick={() => setEditingEdge(null)}
            className="px-2 py-0.5 text-xs bg-slate-700 hover:bg-slate-600 text-slate-200 rounded"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Mode hint pill */}
      {mode === 'add-edge' && (
        <div className="absolute top-3 left-3 bg-purple-950/90 border border-purple-600/60 text-purple-200 text-xs px-2.5 py-1 rounded font-mono">
          {edgeStartId
            ? `Select target node for edge from "${edgeStartId}"`
            : 'Click source node to start edge'}
        </div>
      )}
    </div>
  );
};
