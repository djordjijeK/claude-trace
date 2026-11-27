import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Icon } from "./components/Icon";
import { Outline } from "./components/Outline";
import { Status } from "./components/Status";
import { Trace } from "./components/Trace";
import { useFollowLatest } from "./components/useFollowLatest";
import { fetchRecordings } from "./run/api";
import type { Run } from "./run/run";
import { buildExecutionTrace } from "./run/tree";
import { useConversation } from "./run/useConversation";

export function App() {
    const { runs, running, canStop, sessionId, send, stop, startOver } = useConversation();
    const [recordings, setRecordings] = useState<string[]>([]);
    const [prompt, setPrompt] = useState("");
    const promptBox = useRef<HTMLTextAreaElement>(null);
    useFollowLatest(runs);

    useEffect(() => {
        fetchRecordings().then(setRecordings, () => setRecordings([]));
    }, []);

    // The prompt box starts as one line and grows with its content, up to the CSS max-height.
    useLayoutEffect(() => {
        const box = promptBox.current;
        if (!box) {
            return;
        }

        box.style.height = "auto";
        box.style.height = `${box.scrollHeight + box.offsetHeight - box.clientHeight}px`;
    }, [prompt]);

    const replay = recordings.length > 0;
    const canSend = !running && prompt.trim() !== "";

    function submit(event: FormEvent) {
        event.preventDefault();
        if (!canSend) {
            return;
        }

        send(prompt.trim());
        setPrompt("");
    }

    function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
        if (event.key === "Enter" && !event.shiftKey) {
            submit(event);
        }
    }

    return (
        <div className="layout">
            <main className="app">
                <header className="topbar">
                    <h1>Claude Trace</h1>
                    {replay && (
                        <span className="mode">
                            <Icon name="replay" /> replay mode
                        </span>
                    )}
                    <button
                        type="button"
                        className="button button--ghost topbar__action"
                        onClick={startOver}
                        disabled={runs.length === 0 || running}
                    >
                        <Icon name="plus" /> New conversation
                    </button>
                </header>

                {runs.length === 0 && replay && (
                    <div className="chips">
                        {recordings.map((name) => (
                            <button key={name} type="button" className="chip" onClick={() => send(name)}>
                                {name}
                            </button>
                        ))}
                    </div>
                )}

                {runs.map((run) => (
                    <RunView key={run.key} run={run} />
                ))}

                <form className="composer" onSubmit={submit}>
                    <textarea
                        ref={promptBox}
                        value={prompt}
                        onChange={(event) => setPrompt(event.target.value)}
                        onKeyDown={onKeyDown}
                        placeholder={sessionId ? "type a follow-up…" : replay ? "type a recording name…" : "ask the agent…"}
                        rows={1}
                        autoFocus
                    />

                    {running ? (
                        <button type="button" className="button button--stop" onClick={stop} disabled={!canStop}>
                            <Icon name="stop" /> Stop
                        </button>
                    ) : (
                        <button type="submit" className="button" disabled={!canSend}>
                            <Icon name="send" /> Run
                        </button>
                    )}
                </form>
            </main>

            <Outline runs={runs} />
        </div>
    );
}

function RunView({ run }: { run: Run }) {
    const steps = useMemo(() => buildExecutionTrace(run.trace), [run.trace]);

    return (
        <section className="run" id={`run-${run.key}`}>
            <p className="run__prompt">
                <strong>You</strong> {run.prompt} <Status status={run.status} />
            </p>

            <Trace steps={steps} running={run.status === "RUNNING"} />

            {run.error && <pre className="error">Error: {run.error}</pre>}

            {run.stats && (
                <p className="meta">
                    ${run.stats.costUsd.toFixed(4)} · {(run.stats.durationMillis / 1000).toFixed(1)} s · {run.stats.turns}{" "}
                    {run.stats.turns === 1 ? "turn" : "turns"} · session {run.stats.sessionId.slice(0, 8)}…
                </p>
            )}
        </section>
    );
}
