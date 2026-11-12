export type AlgorithmId = 'dijkstra' | 'astar' | 'tarjan' | 'edmonds-karp';

export interface GraphNode {
  id: string;
  label: string;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  pinned?: boolean;
}

export interface GraphEdge {
  id: string;
  from: string;
  to: string;
  weight: number; // Used as edge weight for Dijkstra/A* and capacity for Edmonds-Karp
}

export interface Graph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  directed: boolean;
}

export interface PriorityQueueEntry {
  nodeId: string;
  priority: number;
  gScore?: number;
  hScore?: number;
}

export interface ResidualEdgeState {
  from: string;
  to: string;
  capacity: number;
  flow: number;
  residual: number;
}

export type AuxState =
  | {
      kind: 'dijkstra';
      queue: readonly PriorityQueueEntry[];
    }
  | {
      kind: 'astar';
      queue: readonly PriorityQueueEntry[];
      gScores: Readonly<Record<string, number>>;
      hScores: Readonly<Record<string, number>>;
      fScores: Readonly<Record<string, number>>;
    }
  | {
      kind: 'tarjan';
      stack: readonly string[];
      disc: Readonly<Record<string, number>>;
      low: Readonly<Record<string, number>>;
      onStack: readonly string[];
      sccs: readonly (readonly string[])[];
    }
  | {
      kind: 'edmonds-karp';
      maxFlow: number;
      bottleneck: number | null;
      augmentingPath: readonly string[];
      residualEdges: readonly ResidualEdgeState[];
      bfsQueue: readonly string[];
    };

export interface ExecutionSnapshot {
  stepIndex: number;
  visited: readonly string[];
  frontier: readonly string[];
  distances: Readonly<Record<string, number>>;
  predecessors: Readonly<Record<string, string | null>>;
  activeNode: string | null;
  activeEdge: { readonly from: string; readonly to: string } | null;
  highlightedPath: readonly string[];
  lineNumber: number; // 1-indexed line in PSEUDOCODE[algorithmId]
  description: string;
  auxState: AuxState;
}

export interface AlgorithmMeta {
  id: AlgorithmId;
  name: string;
  shortName: string;
  complexity: string;
  requiresDirected: boolean;
  requiresTarget: boolean;
  description: string;
}

export interface PresetGraph {
  id: string;
  name: string;
  recommendedAlgo: AlgorithmId;
  defaultSource: string;
  defaultTarget: string;
  description: string;
  graph: Graph;
}
