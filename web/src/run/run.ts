import type { ClaudeEvent, RunEnded, RunEvent, RunStats } from "./types";

export type RunStatus = "RUNNING" | RunEnded["status"];

export interface Run {
    key: string;
    prompt: string;
    runId: string | null;
    resumedSession: string | null;
    status: RunStatus;
    error: string | null;
    trace: ClaudeEvent[];
    stats: RunStats | null;
    sessionCostBefore: number;
}

export function newRun(prompt: string, resumedSession: string | null, sessionCostBefore: number): Run {
    return {
        key: crypto.randomUUID(),
        prompt,
        runId: null,
        resumedSession,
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

    switch (event.__typename) {
        case "RunEnded":
            return { ...run, status: event.status, error: event.error, stats: runStats(run, event.stats) };
        default:
            return { ...run, trace: [...run.trace, event] };
    }
}

export function failRun(run: Run, error: string): Run {
    return { ...run, status: "FAILED", error };
}

function runStats(run: Run, stats: RunStats | null): RunStats | null {
    if (!stats) {
        return null;
    }

    return { ...stats, costUsd: stats.costUsd - run.sessionCostBefore };
}
