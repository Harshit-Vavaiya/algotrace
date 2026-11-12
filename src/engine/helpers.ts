import type { Graph, GraphNode } from './types';

export interface AdjNeighbor {
  to: string;
  weight: number;
}

/**
 * Builds a deterministic adjacency list sorted by neighbor ID.
 * For undirected graphs, each edge (u, v) is added in both directions.
 */
export function buildAdjacencyList(graph: Graph, forceDirected = false): Record<string, AdjNeighbor[]> {
  const adj: Record<string, AdjNeighbor[]> = {};
  for (const node of graph.nodes) {
    adj[node.id] = [];
  }
  for (const edge of graph.edges) {
    if (adj[edge.from]) {
      adj[edge.from].push({ to: edge.to, weight: edge.weight });
    }
    if (!graph.directed && !forceDirected && adj[edge.to] && edge.from !== edge.to) {
      adj[edge.to].push({ to: edge.from, weight: edge.weight });
    }
  }
  for (const key of Object.keys(adj)) {
    adj[key].sort((a, b) => a.to.localeCompare(b.to));
  }
  return adj;
}

export function reconstructPath(
  predecessors: Readonly<Record<string, string | null>>,
  target: string
): string[] {
  const path: string[] = [];
  let curr: string | null = target;
  const seen = new Set<string>();
  while (curr !== null && !seen.has(curr)) {
    seen.add(curr);
    path.unshift(curr);
    curr = predecessors[curr] ?? null;
  }
  return path;
}

export function euclideanHeuristic(a: GraphNode, b: GraphNode, scale = 50): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.round((Math.hypot(dx, dy) / scale) * 100) / 100;
}
