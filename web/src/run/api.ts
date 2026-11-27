import { request, subscribe } from "../graphql/client";
import type { RunEvent, StartRunInput } from "./types";

const RECORDINGS = `
    query Recordings {
        recordings
    }
`;

const START_RUN = `
    mutation StartRun($input: StartRunInput!) {
        startRun(input: $input)
    }
`;

const CANCEL_RUN = `
    mutation CancelRun($runId: ID!) {
        cancelRun(runId: $runId)
    }
`;

const RUN_EVENTS = `
    subscription RunEvents($runId: ID!) {
        runEvents(runId: $runId) {
            __typename
            ... on ClaudeEvent {
                parentToolUseId
            }
            ... on AgentText {
                text
            }
            ... on ToolCall {
                toolUseId
                name
                input
            }
            ... on ToolResult {
                toolUseId
                content
                isError
            }
            ... on SubagentEnded {
                toolUseId
                subagentStatus: status
                durationMillis
                toolUses
            }
            ... on RunEnded {
                status
                error
                stats {
                    sessionId
                    costUsd
                    durationMillis
                    turns
                }
            }
        }
    }
`;

export async function fetchRecordings(): Promise<string[]> {
    const data = await request<{ recordings: string[] }>(RECORDINGS);
    return data.recordings;
}

export async function startRun(input: StartRunInput): Promise<string> {
    const data = await request<{ startRun: string }>(START_RUN, { input });
    return data.startRun;
}

export async function cancelRun(runId: string): Promise<void> {
    await request<{ cancelRun: boolean }>(CANCEL_RUN, { runId });
}

export async function* followRun(runId: string, signal: AbortSignal): AsyncGenerator<RunEvent> {
    for await (const data of subscribe<{ runEvents: RunEvent }>(RUN_EVENTS, { runId }, signal)) {
        yield data.runEvents;
    }
}
