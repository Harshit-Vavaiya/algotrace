# AlgoTrace — System Design & Architecture Specification

## 1. Problem Statement & Architectural Motivation

Interactive algorithm visualizers frequently suffer from **temporal coupling**: the algorithm's control flow is interleaved with `setTimeout` callbacks, `async/await` sleeps, or mutable React component state. This coupling introduces three structural failure modes:
1. **Non-Deterministic Stepping:** Rapidly clicking "Step Forward", "Pause", or "Reset" causes race conditions between pending timers and UI state.
2. **No $O(1)$ Backward Scrubbing:** Imperative mutation destroys prior state; stepping backward requires re-running from $t = 0$ or maintaining ad-hoc undo deltas.
3. **Opaque Auxiliary Data Structures:** Learners see node colors change on a canvas, but cannot inspect the synchronized Priority Queue, DFS recursion stack, `lowlink` values, or residual network capacities at the exact pseudocode line responsible for the transition.

**AlgoTrace** solves these problems using an **Event-Sourced Generator Trace Architecture**. Each graph algorithm is implemented as a pure TypeScript generator (`function*`) that yields immutable `ExecutionSnapshot` objects at every meaningful semantic transition. Materializing the generator into a contiguous `ExecutionSnapshot[]` trace array decouples *algorithmic execution* from *temporal playback*, enabling deterministic $O(1)$ random-access scrubbing to any step $t \in [0, T-1]$.

---

## 2. System Invariants

| ID | Invariant | Enforcement Mechanism |
| :--- | :--- | :--- |
| **INV-1** | **Snapshot Immutability** | Every yielded `ExecutionSnapshot` contains freshly allocated arrays and plain-object maps (`visited`, `frontier`, `distances`, `auxState`). No reference is shared across steps $t_i \neq t_j$. |
| **INV-2** | **Deterministic Trace Equivalence** | For any fixed `(Graph, AlgorithmId, sourceId, targetId)`, repeated executions produce byte-for-byte identical `ExecutionSnapshot[]` sequences. |
| **INV-3** | **Domain Precondition Safety** | Dijkstra and A* validate $w(e) \ge 0$; Edmonds-Karp validates $c(e) \ge 0$ and $s \neq t$; Tarjan's SCC operates on directed graphs (undirected graphs are treated as bidirectional). |
| **INV-4** | **Pseudocode-to-Snapshot Synchronization** | Every yielded snapshot specifies a valid 1-based `lineNumber` corresponding to the static `PSEUDOCODE[algorithmId]` table. |
| **INV-5** | **Canvas Coordinate Bounds** | Force-directed layout clamps all node positions $(x_v, y_v)$ inside $[P, W-P] \times [P, H-P]$ with velocity damping to guarantee convergence. |

---

## 3. End-to-End Architecture

```mermaid
flowchart TB
    subgraph UI["React + Tailwind Split-View UI"]
        Toolbar["Algorithm & Preset Selector / Playback Controls"]
        Canvas["Force-Directed SVG Graph Canvas<br/>(Drag, Add Node/Edge, Edit Weights)"]
        Scrubber["O(1) Time-Travel Scrub Bar<br/>(step t in 0..T-1)"]
        CodePanel["Synchronized Pseudocode Highlighter"]
        Inspector["Live Auxiliary State Inspector<br/>(PQ / Stack / Lowlink / Residual Flow)"]
    end

    subgraph Engine["Pure TypeScript Trace Engine"]
        GraphModel["Graph Model & Presets<br/>(Nodes, Edges, Adjacency)"]
        Generators["Generator Engines (function*)<br/>Dijkstra | A* | Tarjan SCC | Edmonds-Karp"]
        TraceArray["Immutable Trace Buffer<br/>ExecutionSnapshot[]"]
    end

    Toolbar -->|"Select Algo / Preset / Source-Target"| GraphModel
    Canvas -->|"Mutate Topology / Weights / Coords"| GraphModel
    GraphModel -->|"Compile Trace"| Generators
    Generators -->|"yield snapshot"| TraceArray
    Scrubber -->|"Index t -> O(1) lookup"| TraceArray
    TraceArray -->|"snapshot[t]"| Canvas
    TraceArray -->|"snapshot[t].lineNumber"| CodePanel
    TraceArray -->|"snapshot[t].auxState"| Inspector
```

---

## 4. Generator-Replay State Machine (FSM)

```mermaid
stateDiagram-v2
    [*] --> Idle: Graph Loaded
    Idle --> TraceCompiled: Run / Compile Generator
    TraceCompiled --> Playing: Play (interval tick)
    TraceCompiled --> Scrubbing: Step Forward / Backward / Slider
    Playing --> Scrubbing: Pause or Manual Scrub
    Playing --> Completed: t == T - 1
    Scrubbing --> Playing: Resume Play
    Scrubbing --> TraceCompiled: Reset (t = 0)
    Completed --> Scrubbing: Scrub Backward (t < T - 1)
    Completed --> TraceCompiled: Reset (t = 0)
    TraceCompiled --> Idle: Graph Topology Edited (Invalidate Trace)
```

---

## 5. Snapshot Data Contract

Every step $t$ in the trace conforms to the immutable `ExecutionSnapshot` interface:

```ts
export interface ExecutionSnapshot {
  stepIndex: number;
  visited: readonly string[];
  frontier: readonly string[];
  distances: Readonly<Record<string, number>>;
  predecessors: Readonly<Record<string, string | null>>;
  activeNode: string | null;
  activeEdge: { from: string; to: string } | null;
  highlightedPath: readonly string[];
  lineNumber: number; // 1-indexed line in algorithm pseudocode
  description: string; // Human-readable step narration
  auxState: AuxState;  // Discriminated union for PQ, A* f/g/h, Tarjan stack/SCC, or Residual Graph
}
```

---

## 6. Formal Algorithm Specifications

### 6.1 Dijkstra's Shortest Path
- **Domain:** Weighted graph $G = (V, E, w)$ with $w(u, v) \ge 0$.
- **Invariant:** When vertex $u$ is extracted from the min-priority queue $Q$, $d[u] = \delta(s, u)$ (finalized shortest-path distance).
- **Relaxation:** For each $(u, v) \in E$, if $d[u] + w(u, v) < d[v]$, update $d[v] \leftarrow d[u] + w(u, v)$ and $\pi[v] \leftarrow u$.
- **Complexity:** $O((|V| + |E|) \log |V|)$ with binary heap; trace length $T = O(|V| + |E|)$.

### 6.2 A* Informed Search
- **Evaluation Function:** $f(v) = g(v) + h(v)$, where $g(v)$ is the exact path cost from $s$ to $v$, and $h(v)$ is the Euclidean distance heuristic scaled to edge-weight units:
  $$h(v) = \frac{\sqrt{(x_v - x_t)^2 + (y_v - y_t)^2}}{\text{scale}}$$
- **Termination:** Stops immediately when target $t$ is popped from the open set $Q$ (optimal when $h$ is admissible).

### 6.3 Tarjan's Strongly Connected Components (SCC)
- **Domain:** Directed graph $G = (V, E)$.
- **State:** Discovery index $\text{disc}[u]$, low-link value $\text{low}[u] = \min(\text{disc}[u], \min_{(u,v)\in E, v \in S} \text{disc}[v], \min_{u \to v \text{ tree}} \text{low}[v])$, and active stack $S$.
- **SCC Root Condition:** After exploring all outgoing edges of $u$, if $\text{low}[u] = \text{disc}[u]$, pop vertices from $S$ up to $u$ to form a maximal strongly connected component.
- **Complexity:** $O(|V| + |E|)$.

### 6.4 Edmonds-Karp Maximum Flow
- **Domain:** Flow network $G = (V, E, c)$ with source $s$, sink $t$, and capacities $c(u, v) \ge 0$.
- **Residual Network:** $G_f = (V, E_f)$ where $c_f(u, v) = c(u, v) - f(u, v)$ for forward edges and $c_f(v, u) = f(u, v)$ for backward edges.
- **Augmentation:** Repeatedly find the shortest augmenting path $p: s \leadsto t$ in $G_f$ using BFS, compute bottleneck $\Delta = \min_{(u,v) \in p} c_f(u, v)$, and augment flow $f \leftarrow f + \Delta$ until $t$ is unreachable from $s$.
- **Complexity:** $O(|V| \cdot |E|^2)$.

---

## 7. Force-Directed Layout Model

Nodes are positioned in a 2D SVG coordinate space $[0, W] \times [0, H]$ using a Fruchterman-Reingold-inspired spring-electric model:
- **Repulsive Force** between all pairs $(u, v)$: $F_{\text{rep}}(d) = \frac{k^2}{\max(d, \epsilon)}$
- **Attractive Force** along edges $(u, v) \in E$: $F_{\text{att}}(d) = \frac{d^2}{k}$
- **Center Gravity:** Gentle pull toward $(W/2, H/2)$ to prevent disconnected components from drifting to borders.
- **Interactive Override:** Dragging a node pins it (`fx, fy`), bypassing force integration for that node while allowing neighbors to settle around it.
