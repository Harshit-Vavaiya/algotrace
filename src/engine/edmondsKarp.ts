import type { ExecutionSnapshot, Graph, ResidualEdgeState } from './types';

/**
 * Pure generator function for Edmonds-Karp Maximum Flow (BFS Ford-Fulkerson).
 * Tracks forward/backward residual capacities and augmenting paths.
 */
export function* edmondsKarpGenerator(
  graph: Graph,
  sourceId: string,
  targetId: string
): Generator<ExecutionSnapshot, void, unknown> {
  for (const edge of graph.edges) {
    if (edge.weight < 0) {
      throw new Error(`Edmonds-Karp requires non-negative capacities (found ${edge.weight} on ${edge.from}->${edge.to}).`);
    }
  }

  const nodeIds = graph.nodes.map((n) => n.id).sort((a, b) => a.localeCompare(b));
  const capacity: Record<string, Record<string, number>> = {};
  const flow: Record<string, Record<string, number>> = {};
  const neighbors: Record<string, Set<string>> = {};

  for (const u of nodeIds) {
    capacity[u] = {};
    flow[u] = {};
    neighbors[u] = new Set<string>();
  }

  for (const edge of graph.edges) {
    if (!capacity[edge.from] || !capacity[edge.to]) continue;
    capacity[edge.from][edge.to] = (capacity[edge.from][edge.to] ?? 0) + edge.weight;
    flow[edge.from][edge.to] = 0;
    flow[edge.to][edge.from] = flow[edge.to][edge.from] ?? 0;
    neighbors[edge.from].add(edge.to);
    neighbors[edge.to].add(edge.from); // reverse residual link
    if (!graph.directed && edge.from !== edge.to) {
      capacity[edge.to][edge.from] = (capacity[edge.to][edge.from] ?? 0) + edge.weight;
    }
  }

  let maxFlow = 0;
  let stepIndex = 0;

  const getResidualEdges = (): ResidualEdgeState[] =>
    graph.edges.map((e) => {
      const cap = capacity[e.from]?.[e.to] ?? 0;
      const fl = flow[e.from]?.[e.to] ?? 0;
      return {
        from: e.from,
        to: e.to,
        capacity: cap,
        flow: fl,
        residual: cap - fl,
      };
    });

  const snap = (
    lineNumber: number,
    description: string,
    opts: {
      visited?: string[];
      frontier?: string[];
      activeNode?: string | null;
      activeEdge?: { from: string; to: string } | null;
      augmentingPath?: string[];
      bottleneck?: number | null;
      bfsQueue?: string[];
      predecessors?: Record<string, string | null>;
    } = {}
  ): ExecutionSnapshot => {
    const distances: Record<string, number> = {};
    for (const u of nodeIds) {
      distances[u] = u === sourceId ? 0 : Infinity;
    }
    return {
      stepIndex: stepIndex++,
      visited: opts.visited ? [...opts.visited] : [],
      frontier: opts.frontier ? [...opts.frontier] : [],
      distances,
      predecessors: opts.predecessors ? { ...opts.predecessors } : {},
      activeNode: opts.activeNode ?? null,
      activeEdge: opts.activeEdge ? { ...opts.activeEdge } : null,
      highlightedPath: opts.augmentingPath ? [...opts.augmentingPath] : [],
      lineNumber,
      description,
      auxState: {
        kind: 'edmonds-karp',
        maxFlow,
        bottleneck: opts.bottleneck ?? null,
        augmentingPath: opts.augmentingPath ? [...opts.augmentingPath] : [],
        residualEdges: getResidualEdges(),
        bfsQueue: opts.bfsQueue ? [...opts.bfsQueue] : [],
      },
    };
  };

  if (!capacity[sourceId] || !capacity[targetId] || sourceId === targetId) {
    yield snap(1, `Valid distinct source "${sourceId}" and sink "${targetId}" required.`);
    return;
  }

  yield snap(2, `Initialized all edge flows to 0 and maxFlow = 0.`);

  while (true) {
    // BFS in residual network G_f
    const parent: Record<string, string | null> = {};
    for (const u of nodeIds) parent[u] = null;
    const visited = new Set<string>([sourceId]);
    const queue: string[] = [sourceId];
    let foundTarget = false;

    yield snap(3, `Starting BFS in residual network G_f from source ${sourceId}.`, {
      visited: [sourceId],
      frontier: [sourceId],
      activeNode: sourceId,
      bfsQueue: queue,
      predecessors: parent,
    });

    while (queue.length > 0) {
      const u = queue.shift()!;
      if (u === targetId) {
        foundTarget = true;
        break;
      }

      const sortedNeighbors = Array.from(neighbors[u]).sort((a, b) => a.localeCompare(b));
      for (const v of sortedNeighbors) {
        const resCap = (capacity[u][v] ?? 0) - (flow[u][v] ?? 0);
        if (!visited.has(v) && resCap > 0) {
          visited.add(v);
          parent[v] = u;
          queue.push(v);
          if (v === targetId) {
            foundTarget = true;
            break;
          }
        }
      }
      if (foundTarget) break;
    }

    if (!foundTarget) {
      yield snap(9, `No augmenting path remains in G_f. Maximum flow from ${sourceId} to ${targetId} = ${maxFlow}.`, {
        visited: Array.from(visited),
      });
      return;
    }

    // Reconstruct augmenting path and compute bottleneck
    const path: string[] = [];
    let bottleneck = Infinity;
    let curr: string | null = targetId;
    while (curr !== null) {
      path.unshift(curr);
      const p: string | null = parent[curr];
      if (p !== null) {
        const resCap = (capacity[p][curr] ?? 0) - (flow[p][curr] ?? 0);
        bottleneck = Math.min(bottleneck, resCap);
      }
      curr = p;
    }

    yield snap(
      4,
      `Found shortest augmenting path ${path.join(' -> ')} with bottleneck capacity Δ = ${bottleneck}.`,
      {
        visited: Array.from(visited),
        augmentingPath: path,
        bottleneck,
        predecessors: parent,
      }
    );

    // Augment along path
    for (let i = 0; i < path.length - 1; i++) {
      const u = path[i];
      const v = path[i + 1];
      flow[u][v] = (flow[u][v] ?? 0) + bottleneck;
      flow[v][u] = (flow[v][u] ?? 0) - bottleneck;

      yield snap(
        6,
        `Augmented edge (${u} -> ${v}) by +${bottleneck} (and reverse residual ${v} -> ${u} by -${bottleneck}).`,
        {
          visited: Array.from(visited),
          activeNode: v,
          activeEdge: { from: u, to: v },
          augmentingPath: path,
          bottleneck,
          predecessors: parent,
        }
      );
    }

    maxFlow += bottleneck;
    yield snap(
      8,
      `Added bottleneck ${bottleneck} to maxFlow. Current total maxFlow = ${maxFlow}.`,
      {
        visited: Array.from(visited),
        augmentingPath: path,
        bottleneck,
        predecessors: parent,
      }
    );
  }
}
