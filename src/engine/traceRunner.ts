import { astarGenerator } from './astar';
import { dijkstraGenerator } from './dijkstra';
import { edmondsKarpGenerator } from './edmondsKarp';
import { tarjanGenerator } from './tarjan';
import type { AlgorithmId, ExecutionSnapshot, Graph } from './types';

export interface TraceResult {
  snapshots: ExecutionSnapshot[];
  error: string | null;
}

/**
 * Compiles a pure generator execution into an immutable trace array
 * for O(1) random-access scrubbing.
 */
export function compileTrace(
  graph: Graph,
  algorithmId: AlgorithmId,
  sourceId: string,
  targetId: string
): TraceResult {
  try {
    let gen: Generator<ExecutionSnapshot, void, unknown>;
    switch (algorithmId) {
      case 'dijkstra':
        gen = dijkstraGenerator(graph, sourceId, targetId);
        break;
      case 'astar':
        gen = astarGenerator(graph, sourceId, targetId);
        break;
      case 'tarjan':
        gen = tarjanGenerator(graph);
        break;
      case 'edmonds-karp':
        gen = edmondsKarpGenerator(graph, sourceId, targetId);
        break;
    }

    const snapshots: ExecutionSnapshot[] = [];
    for (const snapshot of gen) {
      snapshots.push(snapshot);
    }
    return { snapshots, error: null };
  } catch (err) {
    return {
      snapshots: [],
      error: err instanceof Error ? err.message : 'Unknown trace compilation error.',
    };
  }
}
