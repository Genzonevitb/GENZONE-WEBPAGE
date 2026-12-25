import type { MotionValue } from "motion/react";
import { FloatingTunnelStage } from "./FloatingTunnelStage";
import { TunnelStage } from "./TunnelStage";

export const FLOATING_TUNNEL_ENABLED = true;

export interface Scene2SectionProps {
  /** Optional hero scroll progress hook (already synced through shared WebGL context & scroll overlap). */
  heroProgress?: MotionValue<number>;
}

/**
 * Scene 2 container anchored at `#about`: renders the 3D Floating About Tunnel
 * with burn-through choreography and white-flash portal handoff into the Retro TV.
 */
export function Scene2Section(_props: Scene2SectionProps) {
  return FLOATING_TUNNEL_ENABLED ? <FloatingTunnelStage /> : <TunnelStage />;
}
