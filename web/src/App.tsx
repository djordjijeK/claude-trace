import { useRef, useState, type FormEvent } from "react";
import { followRun, startRun } from "./run/api";
import type { RunEvent } from "./run/types";

// Temporary: proves the whole pipeline works before any real UI exists. Replaced in F14.
export function App() {
    const [prompt, setPrompt] = useState("List the files here");
    const [events, setEvents] = useState<RunEvent[]>([]);
    const [error, setError] = useState<string | null>(null);
    const controller = useRef<AbortController | null>(null);

    async function run(submit: FormEvent) {
        submit.preventDefault();
        controller.current?.abort(); // stop following the previous run
        const abort = new AbortController();
        controller.current = abort;
        setEvents([]);
        setError(null);
        try {
            const runId = await startRun({ prompt, sessionId: null });
            for await (const event of followRun(runId, abort.signal)) {
                setEvents((current) => [...current, event]);
            }
        } catch (failure) {
            if (!abort.signal.aborted) setError(String(failure));
        }
    }

    return (
        <main>
            <form onSubmit={run}>
                <input value={prompt} onChange={(change) => setPrompt(change.target.value)} size={60} />
                <button>Run</button>
            </form>
            {error && <p>{error}</p>}
            <pre>{events.map((event) => JSON.stringify(event)).join("\n")}</pre>
        </main>
    );
}
