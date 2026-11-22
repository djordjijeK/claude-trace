package io.github.djordjijek.claudetrace.event;

import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import io.github.djordjijek.claudetrace.event.RunEvent.AgentText;
import io.github.djordjijek.claudetrace.event.RunEvent.ClaudeEvent;
import io.github.djordjijek.claudetrace.event.RunEvent.RunStats;
import io.github.djordjijek.claudetrace.event.RunEvent.SubagentEnded;
import io.github.djordjijek.claudetrace.event.RunEvent.ToolCall;
import io.github.djordjijek.claudetrace.event.RunEvent.ToolResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

public final class EventParser {
    private final JsonMapper json;

    public EventParser() {
        this.json = JsonMapper.shared();
    }

    public record JsonEvent(List<ClaudeEvent> claudeEvents, RunStats runStats) {
        private static final JsonEvent EMPTY = new JsonEvent(List.of(), null);

        private static JsonEvent of(List<ClaudeEvent> events) {
            return new JsonEvent(events, null);
        }

        private static JsonEvent of(RunStats stats) {
            return new JsonEvent(List.of(), stats);
        }
    }

    public JsonEvent parse(String line) {
        JsonNode event = json.readTree(line);

        JsonNode parent = event.path("parent_tool_use_id");
        String parentToolUseId = parent.isString() ? parent.asString() : null;

        Stream<JsonNode> contentBlocks = event.path("message").path("content").valueStream();

        return switch (event.path("type").asString()) {
            case "assistant" -> JsonEvent.of(contentBlocks
                    .flatMap(contentBlock -> assistantEvent(parentToolUseId, contentBlock))
                    .toList());
            case "user" -> JsonEvent.of(contentBlocks
                    .flatMap(contentBlock -> toolResultEvent(parentToolUseId, contentBlock))
                    .toList());
            case "system" -> systemEvent(parentToolUseId, event);
            case "result" -> JsonEvent.of(runStats(event));
            default -> JsonEvent.EMPTY;
        };
    }

    private static Stream<ClaudeEvent> assistantEvent(String parentToolUseId, JsonNode contentBlock) {
        return switch (contentBlock.path("type").asString()) {
            case "text" -> Stream.of(new AgentText(parentToolUseId, contentBlock.path("text").asString()));
            case "tool_use" -> Stream.of(new ToolCall(
                    parentToolUseId,
                    contentBlock.path("id").asString(),
                    contentBlock.path("name").asString(),
                    contentBlock.path("input").toString()));
            default -> Stream.empty();
        };
    }

    private static Stream<ClaudeEvent> toolResultEvent(String parentToolUseId, JsonNode contentBlock) {
        if (!contentBlock.path("type").asString().equals("tool_result")) {
            return Stream.empty();
        }

        return Stream.of(new ToolResult(
                parentToolUseId,
                contentBlock.path("tool_use_id").asString(),
                contentText(contentBlock.path("content")),
                contentBlock.path("is_error").asBoolean(false)));
    }

    private static JsonEvent systemEvent(String parentToolUseId, JsonNode event) {
        if (!event.path("subtype").asString().equals("task_notification")) {
            return JsonEvent.EMPTY;
        }

        JsonNode usage = event.path("usage");

        return JsonEvent.of(List.of(new SubagentEnded(
                parentToolUseId,
                event.path("tool_use_id").asString(),
                event.path("status").asString(),
                usage.path("duration_ms").asInt(),
                usage.path("tool_uses").asInt())));
    }

    private static RunStats runStats(JsonNode event) {
        return new RunStats(
                event.path("session_id").asString(),
                event.path("total_cost_usd").asDouble(),
                event.path("duration_ms").asInt(),
                event.path("num_turns").asInt());
    }

    private static String contentText(JsonNode content) {
        if (content.isString()) {
            return content.asString();
        }

        return content.valueStream()
                .map(block -> block.path("text").asString(""))
                .collect(Collectors.joining("\n"));
    }
}
