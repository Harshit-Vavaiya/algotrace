# AlgoTrace — Interactive Graph & Algorithm Execution Sandbox

**AlgoTrace** is an interactive graph-theory and algorithm execution sandbox built with **TypeScript, React, Vite, SVG Force-Directed Layout, Tailwind CSS, and Vitest**. It visualizes step-by-step state transitions for pathfinding, connectivity, and network-flow algorithms using deterministic **Event-Sourced Generator Replay**.

## Key Features

1. **Interactive Graph Editor & Force-Directed SVG Canvas**
   - Drag nodes with live physics-based force relaxation (or pin/unpin layout).
   - Add nodes, create directed/weighted edges, and edit edge weights inline.
   - Toggle between directed and undirected modes, or load curated classic preset graphs (Dijkstra Shortest Path, A* Spatial Grid, Tarjan Multi-SCC Digraph, Edmonds-Karp Flow Network).
2. **Deterministic Generator Trace Engines (`function*`)**
   - **Dijkstra's Shortest Path** — Min-priority queue relaxation with finalized distance tracking.
   - **A* Search** — Informed search with Euclidean heuristic $f(n) = g(n) + h(n)$ inspection.
   - **Tarjan's SCC** — Single-pass DFS discovering strongly connected components with `disc`, `low`, and active stack tracking.
   - **Edmonds-Karp Max-Flow** — BFS augmenting paths with live residual capacity network inspection.
3. **Split-View Debugger & $O(1)$ Time-Travel Scrubbing**
   - Synchronized pseudocode line highlighting.
   - Live auxiliary state inspector (Priority Queue, A* $f/g/h$ table, Tarjan stack & SCC partitions, Residual Graph edges & bottleneck flow).
   - Play/Pause, Step Forward/Backward, Speed Control, and $O(1)$ random-access timeline scrubber.

## Architecture Overview

```mermaid
flowchart LR
    G["Graph Model (V, E)"] --> Gen["Pure TS Generator (function*)"]
    Gen -->|"yield ExecutionSnapshot"| Buf["Trace Buffer: Snapshot[]"]
    Buf -->|"O(1) index [t]"| Canvas["SVG Graph Canvas"]
    Buf -->|"O(1) index [t]"| Pseudo["Pseudocode Highlighter"]
    Buf -->|"O(1) index [t]"| Aux["PQ / Stack / Residual Inspector"]
```

## Getting Started

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Type-check
npx tsc --noEmit

# Run unit tests (Vitest)
npx vitest run

# Production build
npm run build
```

## Docker

```bash
docker build -t algotrace .
docker run -p 8080:80 algotrace
```
