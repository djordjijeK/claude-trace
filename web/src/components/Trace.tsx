import Markdown from "react-markdown";
import { callStatus, type Step, type ToolStep } from "../run/tree";
import { Status } from "./Status";
import { ToolOutput } from "./ToolOutput";

export function Trace({ steps, running }: { steps: Step[]; running: boolean }) {
    return (
        <div className="trace">
            {steps.map((step) =>
                "agentText" in step ? (
                    <div key={step.id} id={`text-${step.id}`} className="text">
                        <Markdown>{step.agentText.text}</Markdown>
                    </div>
                ) : step.toolCall.name === "Agent" ? (
                    <SubagentView key={step.toolCall.toolUseId} step={step} running={running} />
                ) : (
                    <ToolCallView key={step.toolCall.toolUseId} step={step} running={running} />
                ),
            )}
        </div>
    );
}

function ToolCallView({ step, running }: { step: ToolStep; running: boolean }) {
    const input: Record<string, unknown> = JSON.parse(step.toolCall.input);

    return (
        <div className="call" id={`call-${step.toolCall.toolUseId}`}>
            <details className="call__row">
                <summary>
                    <span className="tool">{step.toolCall.name}</span>
                    <code className="call__arg">{summarize(input)}</code>
                    <Status status={callStatus(step, running)} />
                </summary>

                <pre className="call__input">{JSON.stringify(input, null, 2)}</pre>
            </details>

            {step.toolResult && <ToolOutput result={step.toolResult} />}
        </div>
    );
}

function SubagentView({ step, running }: { step: ToolStep; running: boolean }) {
    const input: Record<string, unknown> = JSON.parse(step.toolCall.input);

    return (
        <details open className="subagent" id={`call-${step.toolCall.toolUseId}`}>
            <summary>
                <span className="tool tool--agent">{step.toolCall.name}</span>
                <code className="call__arg">{summarize(input)}</code>
                <Status status={callStatus(step, running)} />
                <span className="subagent__count">{step.children.length} steps</span>
            </summary>

            <div className="subagent__body">
                <Trace steps={step.children} running={running} />
                {step.toolResult && <ToolOutput result={step.toolResult} />}
            </div>
        </details>
    );
}

function summarize(input: Record<string, unknown>): string {
    const preferred = ["command", "file_path", "pattern", "description", "url", "query"];
    const key = preferred.find((name) => typeof input[name] === "string");
    const value = key ? input[key] : Object.values(input).find((candidate) => typeof candidate === "string");
    const text = typeof value === "string" ? value : "";

    return text.length > 64 ? `${text.slice(0, 64)}…` : text;
}
