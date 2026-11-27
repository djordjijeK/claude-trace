import { useEffect, useRef, useState } from "react";
import { applyEvent, failRun, newRun, type Run } from "./run";
import { cancelRun, followRun, startRun } from "./api";

export function useConversation() {
    const [runs, setRuns] = useState<Run[]>([]);
    const connection = useRef<AbortController | null>(null);

    useEffect(() => () => connection.current?.abort(), []);

    const current = runs.at(-1);
    const running = current?.status === "RUNNING";
    const sessionId = runs.findLast((run) => run.stats)?.stats?.sessionId ?? null;
    const sessionCost = runs.reduce((total, run) => total + (run.stats?.costUsd ?? 0), 0);

    function updateRun(key: string, update: (run: Run) => Run) {
        setRuns((all) => all.map((run) => (run.key === key ? update(run) : run)));
    }

    async function send(prompt: string) {
        const run = newRun(prompt, sessionId, sessionCost);
        setRuns((all) => [...all, run]);

        const controller = new AbortController();
        connection.current = controller;

        try {
            const runId = await startRun({ prompt, sessionId });
            updateRun(run.key, (latest) => ({ ...latest, runId }));

            for await (const event of followRun(runId, controller.signal)) {
                updateRun(run.key, (latest) => applyEvent(latest, event));
            }

            updateRun(run.key, (latest) =>
                latest.status === "RUNNING" ? failRun(latest, "The connection closed before the run ended.") : latest,
            );
        } catch (error) {
            if (!controller.signal.aborted) {
                updateRun(run.key, (latest) => failRun(latest, String(error)));
            }
        }
    }

    async function stop() {
        if (!current?.runId) {
            return;
        }

        try {
            await cancelRun(current.runId);
        } catch (error) {
            updateRun(current.key, (latest) => failRun(latest, `Could not stop the run: ${error}`));
        }
    }

    function startOver() {
        connection.current?.abort();
        setRuns([]);
    }

    return { runs, running, canStop: running && current?.runId != null, sessionId, send, stop, startOver };
}
