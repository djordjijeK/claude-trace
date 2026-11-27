import type { AgentText, ClaudeEvent, SubagentEnded, ToolCall, ToolResult } from "./types";

export type Step = TextStep | ToolStep;

export interface TextStep {
    id: string;
    agentText: AgentText;
}

export interface ToolStep {
    toolCall: ToolCall;
    toolResult?: ToolResult;
    subagentEnded?: SubagentEnded;
    children: Step[];
}

export function buildExecutionTrace(trace: ClaudeEvent[], runKey: string): Step[] {
    const actions = new Map<string | null, ClaudeEvent[]>();
    const results = new Map<string, ToolResult>();
    const subagentEndings = new Map<string, SubagentEnded>();

    for (const event of trace) {
        switch (event.__typename) {
            case "ToolResult":
                results.set(event.toolUseId, event);
                break;
            case "SubagentEnded":
                subagentEndings.set(event.toolUseId, event);
                break;
            default: {
                const siblings = actions.get(event.parentToolUseId) ?? [];
                siblings.push(event);
                actions.set(event.parentToolUseId, siblings);
            }
        }
    }

    const toStep = (action: ClaudeEvent, index: number): Step =>
        action.__typename === "AgentText"
            ? { id: `${action.parentToolUseId ?? runKey}-${index}`, agentText: action }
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
