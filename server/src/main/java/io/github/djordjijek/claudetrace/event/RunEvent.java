package io.github.djordjijek.claudetrace.event;

import java.util.Objects;

public sealed interface RunEvent permits RunEvent.ClaudeEvent, RunEvent.RunEnded {
    sealed interface ClaudeEvent extends RunEvent
            permits RunEvent.AgentText, RunEvent.ToolCall, RunEvent.ToolResult, RunEvent.SubagentEnded {
        String parentToolUseId();
    }

    record AgentText(String parentToolUseId, String text) implements ClaudeEvent {}

    record ToolCall(String parentToolUseId, String toolUseId, String name, String input) implements ClaudeEvent {}

    record ToolResult(String parentToolUseId, String toolUseId, String content, boolean isError)
            implements ClaudeEvent {}

    record SubagentEnded(String parentToolUseId, String toolUseId, String status, int durationMillis, int toolUses)
            implements ClaudeEvent {}

    record RunStats(String sessionId, double costUsd, int durationMillis, int turns) {
        public static RunStats combine(RunStats total, RunStats next) {
            if (total == null) {
                return next;
            }

            return new RunStats(
                    next.sessionId(),
                    next.costUsd(),
                    total.durationMillis() + next.durationMillis(),
                    total.turns() + next.turns());
        }
    }

    record RunEnded(RunStatus status, String error, RunStats stats) implements RunEvent {
        public RunEnded {
            Objects.requireNonNull(status, "status");

            if ((status == RunStatus.FAILED) != (error != null)) {
                throw new IllegalArgumentException("error must be set if and only if status is FAILED");
            }
        }

        public static RunEnded finished(RunStats stats) {
            return new RunEnded(RunStatus.FINISHED, null, stats);
        }

        public static RunEnded failed(String error, RunStats stats) {
            return new RunEnded(RunStatus.FAILED, error, stats);
        }

        public static RunEnded cancelled(RunStats stats) {
            return new RunEnded(RunStatus.CANCELLED, null, stats);
        }
    }

    enum RunStatus {
        FINISHED,
        FAILED,
        CANCELLED
    }
}
