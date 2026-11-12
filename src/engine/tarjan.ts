import { buildAdjacencyList } from './helpers';
import type { ExecutionSnapshot, Graph } from './types';

/**
 * Pure generator function for Tarjan's Strongly Connected Components (SCC) algorithm.
 * Operates on directed adjacency; yields snapshots for discovery, back-edge updates, and SCC emission.
 */
export function* tarjanGenerator(graph: Graph): Generator<ExecutionSnapshot, void, unknown> {
  const adj = buildAdjacencyList(graph, true);
  const disc: Record<string, number> = {};
  const low: Record<string, number> = {};
  const onStack = new Set<string>();
  const stack: string[] = [];
  const sccs: string[][] = [];
  const visited = new Set<string>();
  let index = 0;
  let stepIndex = 0;

  const snap = (
    lineNumber: number,
    description: string,
    activeNode: string | null = null,
    activeEdge: { from: string; to: string } | null = null
  ): ExecutionSnapshot => ({
    stepIndex: stepIndex++,
    visited: Array.from(visited),
    frontier: [...stack],
    distances: { ...low },
    predecessors: {},
    activeNode,
    activeEdge: activeEdge ? { ...activeEdge } : null,
    highlightedPath: sccs.length > 0 ? [...sccs[sccs.length - 1]] : [],
    lineNumber,
    description,
    auxState: {
      kind: 'tarjan',
      stack: [...stack],
      disc: { ...disc },
      low: { ...low },
      onStack: Array.from(onStack),
      sccs: sccs.map((comp) => [...comp]),
    },
  });

  yield snap(2, `Initialized discovery index = 0, empty DFS stack, and SCC list.`);

  function* strongConnect(u: string): Generator<ExecutionSnapshot, void, unknown> {
    disc[u] = index;
    low[u] = index;
    index++;
    stack.push(u);
    onStack.add(u);
    visited.add(u);

    yield snap(
      6,
      `Assigned disc[${u}] = low[${u}] = ${disc[u]} and pushed ${u} onto stack.`,
      u
    );

    for (const edge of adj[u] ?? []) {
      const v = edge.to;
      if (disc[v] === undefined) {
        yield snap(8, `Tree edge (${u} -> ${v}): ${v} unvisited, recursing.`, u, { from: u, to: v });
        yield* strongConnect(v);
        const prevLow = low[u];
        low[u] = Math.min(low[u], low[v]);
        yield snap(
          9,
          `Returned from ${v}: updated low[${u}] = min(${prevLow}, low[${v}]=${low[v]}) = ${low[u]}.`,
          u,
          { from: u, to: v }
        );
      } else if (onStack.has(v)) {
        const prevLow = low[u];
        low[u] = Math.min(low[u], disc[v]);
        yield snap(
          11,
          `Back-edge (${u} -> ${v}) to node on stack: low[${u}] = min(${prevLow}, disc[${v}]=${disc[v]}) = ${low[u]}.`,
          u,
          { from: u, to: v }
        );
      }
    }

    if (low[u] === disc[u]) {
      const component: string[] = [];
      while (stack.length > 0) {
        const w = stack.pop()!;
        onStack.delete(w);
        component.push(w);
        if (w === u) break;
      }
      sccs.push(component);
      yield snap(
        13,
        `Root ${u} has low[${u}] == disc[${u}] (${disc[u]}). Emitted SCC #${sccs.length}: {${component.join(', ')}}.`,
        u
      );
    }
  }

  const sortedNodes = [...graph.nodes].sort((a, b) => a.id.localeCompare(b.id));
  for (const node of sortedNodes) {
    if (disc[node.id] === undefined) {
      yield snap(4, `Starting DFS from unvisited vertex ${node.id}.`, node.id);
      yield* strongConnect(node.id);
    }
  }

  yield snap(
    1,
    `Tarjan's SCC complete. Found ${sccs.length} strongly connected component(s).`
  );
}
