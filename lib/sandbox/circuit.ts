/**
 * Circuit breaker for the sandbox provider.
 *
 * Trips open after `failureThreshold` consecutive failures. While open,
 * calls are rejected immediately without touching the provider. After
 * `cooldownMs` the circuit enters half-open and allows a single trial call;
 * success closes it, failure re-opens it.
 */

export type CircuitState = "closed" | "open" | "half-open";

export interface CircuitBreakerOptions {
  failureThreshold?: number;
  cooldownMs?: number;
}

export class CircuitBreaker {
  private state: CircuitState = "closed";
  private failures = 0;
  private cooldownUntil = 0;

  constructor(
    private readonly failureThreshold: number = 3,
    private readonly cooldownMs: number = 60_000,
  ) {}

  get isOpen(): boolean {
    if (this.state === "open") {
      if (Date.now() >= this.cooldownUntil) {
        this.state = "half-open";
        return false;
      }
      return true;
    }
    return false;
  }

  get stateName(): CircuitState {
    // Refresh state on read.
    void this.isOpen;
    return this.state;
  }

  /** Call before executing. Returns false when the circuit is open. */
  allow(): boolean {
    return !this.isOpen;
  }

  /** Record a successful execution. Closes the circuit. */
  recordSuccess(): void {
    this.failures = 0;
    this.state = "closed";
  }

  /** Record a failed execution. May trip the circuit open. */
  recordFailure(): void {
    this.failures += 1;
    if (this.failures >= this.failureThreshold) {
      this.state = "open";
      this.cooldownUntil = Date.now() + this.cooldownMs;
    }
  }

  /** Reset the circuit to closed (mainly for tests). */
  reset(): void {
    this.failures = 0;
    this.state = "closed";
    this.cooldownUntil = 0;
  }
}

export const sandboxCircuit = new CircuitBreaker(3, 60_000);
