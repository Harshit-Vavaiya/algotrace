import { describe, expect, it } from 'vitest';
import { PRESET_GRAPHS } from '../presets';
import { PSEUDOCODE } from '../pseudocode';
import { compileTrace } from '../traceRunner';
import type { AlgorithmId, Graph } from '../types';
import { stepForceLayout } from '../../layout/forceLayout';

function getPreset(id: string) {
  const found = PRESET_GRAPHS.find((p) => p.id === id);
  if (!found) throw new Error(`Preset ${id} not found`);
  return found;
}

describe('AlgoTrace Generator Engines', () => {
  it('Dijkstra computes exact shortest path and distance on classic preset', () => {
    const preset = getPreset('dijkstra-classic');
    const result = compileTrace(preset.graph, 'dijkstra', 'A', 'G');
    expect(result.error).toBeNull();
    expect(result.snapshots.length).toBeGreaterThan(0);

    const last = result.snapshots[result.snapshots.length - 1];
    // Optimal path A -> C(2) -> B(5) -> E(8) -> D(9) -> F(11) -> G(14)
    expect(last.distances['G']).toBe(14);
    expect(last.highlightedPath).toEqual(['A', 'C', 'B', 'E', 'D', 'F', 'G']);
  });

  it('Dijkstra rejects negative edge weights', () => {
    const badGraph: Graph = {
      directed: true,
      nodes: [
        { id: 'A', label: 'A', x: 0, y: 0 },
        { id: 'B', label: 'B', x: 100, y: 0 },
      ],
      edges: [{ id: 'e1', from: 'A', to: 'B', weight: -3 }],
    };
    const result = compileTrace(badGraph, 'dijkstra', 'A', 'B');
    expect(result.error).toMatch(/non-negative/i);
    expect(result.snapshots).toHaveLength(0);
  });

  it('A* finds optimal shortest path and maintains f = g + h', () => {
    const preset = getPreset('astar-spatial');
    const result = compileTrace(preset.graph, 'astar', 'S', 'T');
    expect(result.error).toBeNull();
    const last = result.snapshots[result.snapshots.length - 1];

    // S -> A(4) -> C(8) -> F(11) -> T(14) or S -> B(3) -> D(7) -> F(11) -> T(14)
    expect(last.distances['T']).toBe(14);
    expect(last.highlightedPath[0]).toBe('S');
    expect(last.highlightedPath[last.highlightedPath.length - 1]).toBe('T');

    for (const snap of result.snapshots) {
      if (snap.auxState.kind === 'astar') {
        for (const entry of snap.auxState.queue) {
          if (entry.gScore !== undefined && entry.hScore !== undefined) {
            expect(entry.priority).toBeCloseTo(entry.gScore + entry.hScore, 2);
          }
        }
      }
    }
  });

  it("Tarjan's SCC partitions multi-SCC digraph into exact components", () => {
    const preset = getPreset('tarjan-scc');
    const result = compileTrace(preset.graph, 'tarjan', 'A', 'H');
    expect(result.error).toBeNull();

    const last = result.snapshots[result.snapshots.length - 1];
    expect(last.auxState.kind).toBe('tarjan');
    if (last.auxState.kind === 'tarjan') {
      const normalized = last.auxState.sccs
        .map((comp) => [...comp].sort().join(','))
        .sort();
      expect(normalized).toEqual(['A,B,C', 'D,E', 'F,G', 'H']);
    }
  });

  it('Edmonds-Karp computes exact max-flow = 23 on CLRS flow network', () => {
    const preset = getPreset('edmonds-karp-flow');
    const result = compileTrace(preset.graph, 'edmonds-karp', 'S', 'T');
    expect(result.error).toBeNull();

    const last = result.snapshots[result.snapshots.length - 1];
    expect(last.auxState.kind).toBe('edmonds-karp');
    if (last.auxState.kind === 'edmonds-karp') {
      expect(last.auxState.maxFlow).toBe(23);
      // Verify capacity constraints on all edges
      for (const re of last.auxState.residualEdges) {
        expect(re.flow).toBeLessThanOrEqual(re.capacity);
        expect(re.residual).toBe(re.capacity - re.flow);
      }
    }
  });

  it('guarantees snapshot immutability, valid pseudocode lines, and deterministic replay', () => {
    const cases: Array<{ presetId: string; algo: AlgorithmId }> = [
      { presetId: 'dijkstra-classic', algo: 'dijkstra' },
      { presetId: 'astar-spatial', algo: 'astar' },
      { presetId: 'tarjan-scc', algo: 'tarjan' },
      { presetId: 'edmonds-karp-flow', algo: 'edmonds-karp' },
    ];

    for (const { presetId, algo } of cases) {
      const preset = getPreset(presetId);
      const run1 = compileTrace(preset.graph, algo, preset.defaultSource, preset.defaultTarget);
      const run2 = compileTrace(preset.graph, algo, preset.defaultSource, preset.defaultTarget);

      expect(run1.snapshots).toEqual(run2.snapshots);
      const maxLine = PSEUDOCODE[algo].length;

      for (let i = 0; i < run1.snapshots.length; i++) {
        const snap = run1.snapshots[i];
        expect(snap.stepIndex).toBe(i);
        expect(snap.lineNumber).toBeGreaterThanOrEqual(1);
        expect(snap.lineNumber).toBeLessThanOrEqual(maxLine);

        if (i > 0) {
          const prev = run1.snapshots[i - 1];
          expect(snap.visited).not.toBe(prev.visited);
          expect(snap.frontier).not.toBe(prev.frontier);
          expect(snap.distances).not.toBe(prev.distances);
          expect(snap.auxState).not.toBe(prev.auxState);
        }
      }
    }
  });

  it('Force-directed layout clamps unpinned nodes and preserves pinned nodes', () => {
    const nodes = [
      { id: 'A', label: 'A', x: 10, y: 10, pinned: false },
      { id: 'B', label: 'B', x: 400, y: 240, pinned: true },
    ];
    const edges = [{ id: 'e1', from: 'A', to: 'B', weight: 1 }];
    const next = stepForceLayout(nodes, edges, { width: 780, height: 480, padding: 40 });

    const a = next.find((n) => n.id === 'A')!;
    const b = next.find((n) => n.id === 'B')!;
    expect(a.x).toBeGreaterThanOrEqual(40);
    expect(a.y).toBeGreaterThanOrEqual(40);
    expect(b.x).toBe(400);
    expect(b.y).toBe(240);
  });
});
