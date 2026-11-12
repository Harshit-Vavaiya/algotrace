import type { GraphEdge, GraphNode } from '../engine/types';

export interface ForceLayoutOptions {
  width: number;
  height: number;
  padding?: number;
  repulsion?: number;
  attraction?: number;
  gravity?: number;
  damping?: number;
  maxSpeed?: number;
}

/**
 * Performs a single Fruchterman-Reingold-inspired force-directed simulation step.
 * Pinned nodes (e.g., actively dragged) are excluded from position updates.
 */
export function stepForceLayout(
  nodes: GraphNode[],
  edges: GraphEdge[],
  opts: ForceLayoutOptions
): GraphNode[] {
  const {
    width,
    height,
    padding = 44,
    repulsion = 4800,
    attraction = 0.012,
    gravity = 0.015,
    damping = 0.82,
    maxSpeed = 12,
  } = opts;

  if (nodes.length === 0) return nodes;

  const fx: Record<string, number> = {};
  const fy: Record<string, number> = {};
  const nodeMap: Record<string, GraphNode> = {};

  for (const n of nodes) {
    fx[n.id] = 0;
    fy[n.id] = 0;
    nodeMap[n.id] = n;
  }

  // Pairwise Coulomb repulsion
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i];
      const b = nodes[j];
      let dx = a.x - b.x;
      let dy = a.y - b.y;
      const distSq = dx * dx + dy * dy;
      const dist = Math.max(Math.sqrt(distSq), 18);
      if (distSq < 1) {
        dx = 1;
        dy = 1;
      }
      const force = repulsion / (dist * dist);
      const ux = (dx / dist) * force;
      const uy = (dy / dist) * force;
      fx[a.id] += ux;
      fy[a.id] += uy;
      fx[b.id] -= ux;
      fy[b.id] -= uy;
    }
  }

  // Hooke spring attraction along edges (ideal length ~140px)
  const idealLength = 140;
  for (const edge of edges) {
    const a = nodeMap[edge.from];
    const b = nodeMap[edge.to];
    if (!a || !b || a.id === b.id) continue;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.max(Math.sqrt(dx * dx + dy * dy), 1);
    const displacement = dist - idealLength;
    const force = attraction * displacement;
    const ux = (dx / dist) * force;
    const uy = (dy / dist) * force;
    fx[a.id] += ux;
    fy[a.id] += uy;
    fx[b.id] -= ux;
    fy[b.id] -= uy;
  }

  // Center gravity
  const cx = width / 2;
  const cy = height / 2;
  for (const n of nodes) {
    fx[n.id] += (cx - n.x) * gravity;
    fy[n.id] += (cy - n.y) * gravity;
  }

  // Integrate velocities & clamp to viewport
  return nodes.map((n) => {
    if (n.pinned) {
      return { ...n, vx: 0, vy: 0 };
    }
    let vx = ((n.vx ?? 0) + fx[n.id]) * damping;
    let vy = ((n.vy ?? 0) + fy[n.id]) * damping;
    const speed = Math.hypot(vx, vy);
    if (speed > maxSpeed) {
      vx = (vx / speed) * maxSpeed;
      vy = (vy / speed) * maxSpeed;
    }
    const nx = Math.min(width - padding, Math.max(padding, n.x + vx));
    const ny = Math.min(height - padding, Math.max(padding, n.y + vy));
    return { ...n, x: nx, y: ny, vx, vy };
  });
}
