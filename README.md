# AlgoTrace

Interactive graph-theory and algorithm execution sandbox with deterministic step-by-step state replay.

## Highlights
- **Generator Event Sourcing:** Pure TypeScript generator functions yield immutable execution snapshots for $O(1)$ forward/backward scrubbing.
- **4 Core Algorithms:** Dijkstra, A* Search, Tarjan's Strongly Connected Components (SCC), and Edmonds-Karp Max-Flow.
- **Synchronized Debugger:** Force-directed SVG graph editor paired with live Priority Queue / Stack / Residual Graph inspection and pseudocode line highlighting.

## Stack
React, TypeScript, Vite, SVG Force-Directed Layout, Tailwind CSS, Vitest.

## Quick Start
```bash
npm install
npm run dev      # Start dev server
npm test         # Run algorithm correctness & snapshot tests
npm run build    # Production build
```

## License
Private (Built for personal experimentation and fun).
