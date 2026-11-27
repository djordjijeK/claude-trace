export type RunEvent = ClaudeEvent | RunEnded;

export type ClaudeEvent = AgentText | ToolCall | ToolResult | SubagentEnded;

interface AgentEvent {
    parentToolUseId: string | null;
}

export interface AgentText extends AgentEvent {
    __typename: "AgentText";
    text: string;
}

export interface ToolCall extends AgentEvent {
    __typename: "ToolCall";
    toolUseId: string;
    name: string;
    input: string;
}

export interface ToolResult extends AgentEvent {
    __typename: "ToolResult";
    toolUseId: string;
    content: string;
    isError: boolean;
}

export interface SubagentEnded extends AgentEvent {
    __typename: "SubagentEnded";
    toolUseId: string;
    subagentStatus: string;
    durationMillis: number;
    toolUses: number;
}

export type RunStatus = "FINISHED" | "FAILED" | "CANCELLED";

export interface RunStats {
    sessionId: string;
    costUsd: number;
    durationMillis: number;
    turns: number;
}

export interface RunEnded {
    __typename: "RunEnded";
    status: RunStatus;
    error: string | null;
    stats: RunStats | null;
}

export interface StartRunInput {
    prompt: string;
    sessionId: string | null;
}
