# Claude Trace

Claude Trace runs Claude Code in headless mode (`claude -p`) and traces each run live: the agent's text,
tool calls and their results, and subagents, including subagents that run in parallel. The server streams
the events to the browser over GraphQL subscriptions and SSE.

<p align="center">
    <img src="recordings/run.png" alt="A run in Claude Trace" width="900" />
</p>

```
┌─────────────┐          prompt          ┌─────────────┐          prompt          ┌─────────────┐
│     Web     │  ──────────────────────▶ │    Server   │  ──────────────────────▶ │  claude -p  │
│   (React)   │  ◀────────────────────── │    (Java)   │  ◀────────────────────── │  (headless) │
└─────────────┘     events over SSE      └─────────────┘   events as JSON lines   └─────────────┘
```

1. The web app sends the prompt with the `startRun` mutation. The server returns a `runId` at once.

2. The server starts `claude -p` on its own thread and reads its output: one JSON line per event.
   In replay mode, the server reads the same lines from a recording file.

3. The server parses each line into a typed event (text, tool call, tool result, subagent end) and keeps it.

4. The web app subscribes to `runEvents(runId)` and gets each event as an SSE frame. From the events, it
   builds the trace on the left and the execution graph on the right.

## GraphQL over SSE

The API is one GraphQL endpoint, `POST /graphql`, with the schema in
[`schema.graphqls`](server/src/main/resources/schema.graphqls):

| Operation | Purpose |
| --- | --- |
| `mutation startRun(input)` | Starts a run and returns its `runId`. A `sessionId` makes it a follow-up. |
| `subscription runEvents(runId)` | Streams the events of the run. |
| `mutation cancelRun(runId)` | Stops the run. |
| `query recordings` | Lists the recordings (replay mode). |

Queries and mutations get a normal JSON response. A subscription sends `Accept: text/event-stream`, and
the response stays open as an SSE stream, with one frame per event:

```
event: next
data: {"data":{"runEvents":{"__typename":"ToolCall", ...}}}

event: complete
```

The events are a GraphQL union: `AgentText`, `ToolCall`, `ToolResult`, `SubagentEnded`, and finally
`RunEnded` with the status and cost.

## Running it

Requirements: Java 25, Node.js, and for live mode the `claude` CLI, installed and logged in.

**Server** (from `server/`, port `8080`, or set `PORT`):

```sh
# Replay mode: plays the recordings in ../recordings. Free and repeatable, no Claude needed.
./mvnw compile exec:java -Dexec.mainClass=io.github.djordjijek.claudetrace.Main -Dexec.args="--replay"

# Live mode: runs the real claude CLI (Haiku model)
./mvnw compile exec:java -Dexec.mainClass=io.github.djordjijek.claudetrace.Main
```

**Web** (from `web/`):

```sh
npm install
npm run dev
```

Vite sends `/graphql` to the server (set `SERVER_PORT` if the server does not use `8080`). In replay mode,
click a recording name to play it.

> **Note:** Live mode runs `claude` with `--dangerously-skip-permissions` in `server/runs/`. The agent can
> run any command there without asking.
