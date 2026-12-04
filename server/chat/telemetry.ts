export type Outcome =
  | "ok"
  | "disabled"
  | "invalid"
  | "sensitive"
  | "timeout"
  | "aborted"
  | "unavailable"
  | "budget"
  | "rate";
// Fixed enum dimensions; never accepts text, IP, session, ID, contact or transcript.
export class ChatMetrics {
  private counts: Record<Outcome, number> = {
    ok: 0,
    disabled: 0,
    invalid: 0,
    sensitive: 0,
    timeout: 0,
    aborted: 0,
    unavailable: 0,
    budget: 0,
    rate: 0,
  };
  private histogram = [0, 0, 0, 0, 0];
  private handoffs = 0;
  private totalMs = 0;
  record(outcome: Outcome, ms: number, handoff = false) {
    this.counts[outcome]++;
    const t = Math.min(60_000, Math.max(0, Number.isFinite(ms) ? ms : 0));
    this.histogram[
      t <= 50 ? 0 : t <= 250 ? 1 : t <= 1000 ? 2 : t <= 2000 ? 3 : 4
    ]++;
    this.totalMs += t;
    if (handoff) this.handoffs++;
  }
  snapshot() {
    return {
      model: "simulation",
      version: "reviewed-registry-1",
      outcomes: { ...this.counts },
      latencyBuckets: [...this.histogram],
      latencyBoundsMs: [50, 250, 1000, 2000, "over2000"],
      totalMs: this.totalMs,
      humanHandoffs: this.handoffs,
      externalCalls: 0,
      costUsd: 0,
      retention: "process lifetime; no raw events",
    };
  }
}
export const chatMetrics = new ChatMetrics();
