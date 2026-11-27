import type { ClaudeEvent, RunEnded, RunEvent, RunStats } from "./types";

export type RunStatus = "RUNNING" | RunEnded["status"];

export interface Run {
    key: string;
    prompt: string;
    runId: string | null;
    status: RunStatus;
    error: string | null;
    trace: ClaudeEvent[];
    stats: RunStats | null;
    sessionCostBefore: number;
}

export function newRun(prompt: string, sessionCostBefore: number): Run {
    return {
        key: crypto.randomUUID(),
        prompt,
        runId: null,
        status: "RUNNING",
        error: null,
        trace: [],
        stats: null,
        sessionCostBefore,
    };
}

export function applyEvent(run: Run, event: RunEvent): Run {
    if (run.status !== "RUNNING") {
        return run;
    }

    if (event.__typename !== "RunEnded") {
        return { ...run, trace: [...run.trace, event] };
    }

    const stats = event.stats && { ...event.stats, costUsd: event.stats.costUsd - run.sessionCostBefore };
    return { ...run, status: event.status, error: event.error, stats };
}

export function failRun(run: Run, error: string): Run {
    return { ...run, status: "FAILED", error };
}
