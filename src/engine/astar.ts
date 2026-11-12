import { buildAdjacencyList, euclideanHeuristic, reconstructPath } from './helpers';
import type { ExecutionSnapshot, Graph, GraphNode, PriorityQueueEntry } from './types';

/**
 * Pure generator function for A* Informed Search.
 * Uses Euclidean coordinate distance scaled to edge-weight units as h(n).
 */
export function* astarGenerator(
  graph: Graph,
  sourceId: string,
  targetId: string
): Generator<ExecutionSnapshot, void, unknown> {
  for (const edge of graph.edges) {
    if (edge.weight < 0) {
      throw new Error(`A* requires non-negative edge weights (found ${edge.weight} on ${edge.from}->${edge.to}).`);
    }
  }

  const adj = buildAdjacencyList(graph);
  const nodeMap: Record<string, GraphNode> = {};
  for (const n of graph.nodes) nodeMap[n.id] = n;

  const gScores: Record<string, number> = {};
  const hScores: Record<string, number> = {};
  const fScores: Record<string, number> = {};
  const prev: Record<string, string | null> = {};
  const closedSet = new Set<string>();
  const openSet: PriorityQueueEntry[] = [];
  let stepIndex = 0;

  const targetNode = nodeMap[targetId];
  for (const n of graph.nodes) {
    gScores[n.id] = Infinity;
    hScores[n.id] = targetNode ? euclideanHeuristic(n, targetNode) : 0;
    fScores[n.id] = Infinity;
    prev[n.id] = null;
  }

  const snap = (
    lineNumber: number,
    description: string,
    activeNode: string | null = null,
    activeEdge: { from: string; to: string } | null = null,
    highlightedPath: string[] = []
  ): ExecutionSnapshot => ({
    stepIndex: stepIndex++,
    visited: Array.from(closedSet),
    frontier: Array.from(new Set(openSet.map((i) => i.nodeId))),
    distances: { ...gScores },
    predecessors: { ...prev },
    activeNode,
    activeEdge: activeEdge ? { ...activeEdge } : null,
    highlightedPath: [...highlightedPath],
    lineNumber,
    description,
    auxState: {
      kind: 'astar',
      queue: openSet.map((i) => ({ ...i })),
      gScores: { ...gScores },
      hScores: { ...hScores },
      fScores: { ...fScores },
    },
  });

  if (!nodeMap[sourceId] || !targetNode) {
    yield snap(1, `Source "${sourceId}" or Target "${targetId}" missing from graph.`);
    return;
  }

  yield snap(2, `Initialized g[v] = ∞, f[v] = ∞, and precomputed Euclidean h[v] to ${targetId}.`);

  gScores[sourceId] = 0;
  fScores[sourceId] = hScores[sourceId];
  openSet.push({
    nodeId: sourceId,
    priority: fScores[sourceId],
    gScore: 0,
    hScore: hScores[sourceId],
  });

  yield snap(
    4,
    `Initialized ${sourceId}: g=0, h=${hScores[sourceId]}, f=${fScores[sourceId]}. Pushed to openSet.`,
    sourceId
  );

  while (openSet.length > 0) {
    openSet.sort((a, b) => (a.priority !== b.priority ? a.priority - b.priority : a.nodeId.localeCompare(b.nodeId)));
    const current = openSet.shift()!;
    const u = current.nodeId;

    if (closedSet.has(u)) {
      continue;
    }

    yield snap(
      6,
      `Popped ${u} from openSet with lowest f=${current.priority} (g=${gScores[u]}, h=${hScores[u]}).`,
      u
    );

    if (u === targetId) {
      const path = reconstructPath(prev, targetId);
      yield snap(
        7,
        `Target ${targetId} reached! Optimal A* path: ${path.join(' -> ')} (cost g=${gScores[targetId]}).`,
        u,
        null,
        path
      );
      return;
    }

    closedSet.add(u);
    yield snap(8, `Added ${u} to closedSet.`, u);

    for (const edge of adj[u] ?? []) {
      const v = edge.to;
      if (closedSet.has(v)) continue;

      const tentativeG = gScores[u] + edge.weight;
      yield snap(
        10,
        `Evaluating neighbor ${v} via (${u} -> ${v}, w=${edge.weight}): tentativeG = ${tentativeG} vs g[${v}] = ${gScores[v] === Infinity ? '∞' : gScores[v]}.`,
        u,
        { from: u, to: v }
      );

      if (tentativeG < gScores[v]) {
        prev[v] = u;
        gScores[v] = tentativeG;
        fScores[v] = Math.round((tentativeG + hScores[v]) * 100) / 100;
        openSet.push({
          nodeId: v,
          priority: fScores[v],
          gScore: gScores[v],
          hScore: hScores[v],
        });
        yield snap(
          13,
          `Updated ${v}: g=${gScores[v]}, h=${hScores[v]}, f=${fScores[v]}. Pushed to openSet.`,
          v,
          { from: u, to: v }
        );
      }
    }
  }

  yield snap(14, `Open set exhausted. No path found from ${sourceId} to ${targetId}.`);
}
