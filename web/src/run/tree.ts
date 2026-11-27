import type { AgentText, ClaudeEvent, SubagentEnded, ToolCall, ToolResult } from "./types";

export type Step = TextStep | ToolStep;

export interface TextStep {
    agentText: AgentText;
}

export interface ToolStep {
    toolCall: ToolCall;
    toolResult?: ToolResult | undefined;
    subagentEnded?: SubagentEnded | undefined;
    children: Step[];
}

interface TraceIndex {
    actions: Map<string | null, ClaudeEvent[]>;
    results: Map<string, ToolResult>;
    subagentEndings: Map<string, SubagentEnded>;
}

function buildTraceIndex(trace: ClaudeEvent[]): TraceIndex {
    const traceIndex: TraceIndex = { actions: new Map(), results: new Map(), subagentEndings: new Map() };

    for (const event of trace) {
        switch (event.__typename) {
            case "ToolResult":
                traceIndex.results.set(event.toolUseId, event);
                break;
            case "SubagentEnded":
                traceIndex.subagentEndings.set(event.toolUseId, event);
                break;
            default: {
                const steps = traceIndex.actions.get(event.parentToolUseId) ?? [];
                steps.push(event);

                traceIndex.actions.set(event.parentToolUseId, steps);
            }
        }
    }

    return traceIndex;
}

export function buildExecutionTrace(trace: ClaudeEvent[]): Step[] {
    const { actions, results, subagentEndings } = buildTraceIndex(trace);

    const toStep = (action: ClaudeEvent): Step =>
        action.__typename === "AgentText"
            ? {
                  agentText: action,
              }
            : {
                  toolCall: action as ToolCall,
                  toolResult: results.get(action.toolUseId),
                  subagentEnded: subagentEndings.get(action.toolUseId),
                  children: (actions.get(action.toolUseId) ?? []).map(toStep),
              };

    return (actions.get(null) ?? []).map(toStep);
}

export type CallStatus = "PENDING" | "DONE" | "ERROR" | "UNANSWERED";

export function callStatus({ toolCall, toolResult, subagentEnded }: ToolStep, running: boolean): CallStatus {
    if (subagentEnded) {
        return subagentEnded.subagentStatus === "completed" ? "DONE" : "ERROR";
    }

    const waitsForSubagent = running && toolCall.name === "Agent";
    if (toolResult && !waitsForSubagent) {
        return toolResult.isError ? "ERROR" : "DONE";
    }

    return running ? "PENDING" : "UNANSWERED";
}
