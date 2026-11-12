import { buildAdjacencyList, reconstructPath } from './helpers';
import type { ExecutionSnapshot, Graph, PriorityQueueEntry } from './types';

/**
 * Pure generator function for Dijkstra's Shortest Path algorithm.
 * Yields an immutable ExecutionSnapshot at each state transition.
 */
export function* dijkstraGenerator(
  graph: Graph,
  sourceId: string,
  targetId: string
): Generator<ExecutionSnapshot, void, unknown> {
  for (const edge of graph.edges) {
    if (edge.weight < 0) {
      throw new Error(`Dijkstra requires non-negative edge weights (found ${edge.weight} on ${edge.from}->${edge.to}).`);
    }
  }

  const adj = buildAdjacencyList(graph);
  const dist: Record<string, number> = {};
  const prev: Record<string, string | null> = {};
  const visited = new Set<string>();
  const pq: PriorityQueueEntry[] = [];
  let stepIndex = 0;

  for (const node of graph.nodes) {
    dist[node.id] = Infinity;
    prev[node.id] = null;
  }

  const snap = (
    lineNumber: number,
    description: string,
    activeNode: string | null = null,
    activeEdge: { from: string; to: string } | null = null,
    highlightedPath: string[] = []
  ): ExecutionSnapshot => ({
    stepIndex: stepIndex++,
    visited: Array.from(visited),
    frontier: Array.from(new Set(pq.map((item) => item.nodeId))),
    distances: { ...dist },
    predecessors: { ...prev },
    activeNode,
    activeEdge: activeEdge ? { ...activeEdge } : null,
    highlightedPath: [...highlightedPath],
    lineNumber,
    description,
    auxState: {
      kind: 'dijkstra',
      queue: pq.map((item) => ({ ...item })),
    },
  });

  if (!(sourceId in dist)) {
    yield snap(1, `Source node "${sourceId}" not found in graph.`);
    return;
  }

  yield snap(2, `Initialized all distances to Infinity and predecessors to null.`);

  dist[sourceId] = 0;
  pq.push({ nodeId: sourceId, priority: 0 });
  yield snap(3, `Set dist[${sourceId}] = 0 and pushed ${sourceId} onto the priority queue.`, sourceId);

  while (pq.length > 0) {
    pq.sort((a, b) => (a.priority !== b.priority ? a.priority - b.priority : a.nodeId.localeCompare(b.nodeId)));
    const current = pq.shift()!;
    const u = current.nodeId;

    yield snap(5, `Popped ${u} with priority ${current.priority} from PQ.`, u);

    if (visited.has(u)) {
      yield snap(6, `Node ${u} is already visited; skipping stale PQ entry.`, u);
      continue;
    }

    visited.add(u);
    yield snap(7, `Marked ${u} as visited (finalized shortest distance = ${dist[u]}).`, u);

    if (u === targetId) {
      const path = reconstructPath(prev, targetId);
      yield snap(
        12,
        `Reached target ${targetId}! Shortest path: ${path.join(' -> ')} (total cost: ${dist[targetId]}).`,
        u,
        null,
        path
      );
      return;
    }

    for (const edge of adj[u] ?? []) {
      const v = edge.to;
      if (visited.has(v)) continue;

      const candidate = dist[u] + edge.weight;
      yield snap(
        9,
        `Inspecting edge (${u} -> ${v}, w=${edge.weight}): candidate dist = ${dist[u]} + ${edge.weight} = ${candidate} vs current dist[${v}] = ${dist[v] === Infinity ? '∞' : dist[v]}.`,
        u,
        { from: u, to: v }
      );

      if (candidate < dist[v]) {
        dist[v] = candidate;
        prev[v] = u;
        pq.push({ nodeId: v, priority: candidate });
        yield snap(
          11,
          `Relaxed (${u} -> ${v}): updated dist[${v}] = ${candidate}, prev[${v}] = ${u}, pushed (${v}, ${candidate}) to PQ.`,
          v,
          { from: u, to: v }
        );
      }
    }
  }

  const finalPath = dist[targetId] < Infinity ? reconstructPath(prev, targetId) : [];
  yield snap(
    12,
    finalPath.length > 0
      ? `Completed Dijkstra. Shortest path to ${targetId}: ${finalPath.join(' -> ')} (cost: ${dist[targetId]}).`
      : `Completed Dijkstra. Target ${targetId} is unreachable from ${sourceId}.`,
    null,
    null,
    finalPath
  );
}
