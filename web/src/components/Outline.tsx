import { useMemo, type MouseEvent } from "react";
import type { Run } from "../run/run";
import { buildExecutionTrace, callStatus, type Step, type ToolStep } from "../run/tree";

/**
 * The conversation as a flow chart: one pill per call, joined by lines. Subagents that run side by
 * side split into columns, each with its own calls, and join again below. A click jumps to the call.
 */
export function Outline({ runs }: { runs: Run[] }) {
    return (
        <aside className="outline" aria-label="Outline">
            <p className="outline__title">outline</p>
            {runs.length === 0 && <p className="outline__empty">The calls of each run show here.</p>}

            <div className="flow">
                {runs.map((run) => (
                    <OutlineRun key={run.key} run={run} />
                ))}
            </div>
        </aside>
    );
}

function OutlineRun({ run }: { run: Run }) {
    const steps = useMemo(() => buildExecutionTrace(run.trace), [run.trace]);

    return (
        <>
            <div className="flow__step">
                <a className="pill pill--you" href={`#run-${run.key}`} onClick={reveal} title={run.prompt}>
                    You
                </a>
            </div>
            <Flow steps={steps} running={run.status === "RUNNING"} />
        </>
    );
}

function Flow({ steps, running }: { steps: Step[]; running: boolean }) {
    return groupCalls(steps).map((group) =>
        isAgent(group[0]) ? (
            <div key={group[0].toolCall.toolUseId} className="flow__step flow__branches">
                {group.map((agent) => (
                    <div key={agent.toolCall.toolUseId} className="flow__branch">
                        <Pill step={agent} running={running} />
                        <Flow steps={agent.children} running={running} />
                        <span className="flow__tail" />
                    </div>
                ))}
            </div>
        ) : (
            <div key={group[0].toolCall.toolUseId} className="flow__step">
                <Pill step={group[0]} running={running} />
            </div>
        ),
    );
}

function Pill({ step, running }: { step: ToolStep; running: boolean }) {
    const kind = isAgent(step) ? "pill--agent" : "pill--tool";
    const status = callStatus(step, running).toLowerCase();

    return (
        <a className={`pill ${kind} pill--${status}`} href={`#call-${step.toolCall.toolUseId}`} onClick={reveal}>
            {step.toolCall.name}
        </a>
    );
}

/**
 * The calls only, in order. Agent calls that follow one another ran side by side, so they form
 * one group of columns. Every other call is a group of one.
 */
function groupCalls(steps: Step[]): ToolStep[][] {
    const groups: ToolStep[][] = [];

    for (const step of steps) {
        if (!("toolCall" in step)) {
            continue;
        }

        const current = groups.at(-1);
        if (current && isAgent(current[0]) && isAgent(step)) {
            current.push(step);
        } else {
            groups.push([step]);
        }
    }

    return groups;
}

function isAgent(step: ToolStep): boolean {
    return step.toolCall.name === "Agent";
}

/** A call inside a folded subagent is hidden, so open every <details> around it before scrolling. */
function reveal(event: MouseEvent<HTMLAnchorElement>) {
    const target = document.getElementById(event.currentTarget.hash.slice(1));
    if (!target) {
        return;
    }

    event.preventDefault();
    for (let element = target.parentElement; element; element = element.parentElement) {
        if (element instanceof HTMLDetailsElement) {
            element.open = true;
        }
    }

    target.scrollIntoView({ behavior: "smooth", block: "center" });
}
