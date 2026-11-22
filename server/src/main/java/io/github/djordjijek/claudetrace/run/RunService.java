package io.github.djordjijek.claudetrace.run;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Flow.Publisher;
import java.util.concurrent.atomic.AtomicReference;

import io.github.djordjijek.claudetrace.agent.AgentRunner;
import io.github.djordjijek.claudetrace.agent.ReplayAgentRunner;
import io.github.djordjijek.claudetrace.agent.RunRequest;
import io.github.djordjijek.claudetrace.event.EventParser;
import io.github.djordjijek.claudetrace.event.EventParser.JsonEvent;
import io.github.djordjijek.claudetrace.event.RunEvent;
import io.github.djordjijek.claudetrace.event.RunEvent.RunEnded;
import io.github.djordjijek.claudetrace.event.RunEvent.RunStats;
import io.github.djordjijek.claudetrace.exceptions.AgentException;

public final class RunService {
    private final AgentRunner agentRunner;
    private final EventParser eventParser;
    private final Map<String, Run> runs;

    public RunService(AgentRunner agentRunner) {
        this.agentRunner = agentRunner;
        this.eventParser = new EventParser();
        this.runs = new ConcurrentHashMap<>();
    }

    public List<String> recordingNames() {
        if (agentRunner instanceof ReplayAgentRunner replayAgentRunner) {
            return replayAgentRunner.recordingNames();
        }

        return List.of();
    }

    public String start(RunRequest runRequest) {
        String runId = UUID.randomUUID().toString();
        RunPublisher publisher = new RunPublisher();

        Thread thread = Thread.ofVirtual()
                .name("run-" + runId)
                .unstarted(() -> publisher.end(execute(runRequest, publisher)));

        runs.put(runId, new Run(publisher, thread));
        thread.start();

        return runId;
    }

    public Publisher<RunEvent> events(String runId) {
        Run run = runs.get(runId);
        if (run == null) {
            throw new IllegalArgumentException("No run with id " + runId);
        }

        return run.runPublisher();
    }

    public boolean cancel(String runId) {
        Run run = runs.get(runId);
        if (run == null) {
            return false;
        }

        run.thread().interrupt();
        return true;
    }

    private RunEnded execute(RunRequest runRequest, RunPublisher runPublisher) {
        AtomicReference<RunStats> stats = new AtomicReference<>();

        try {
            agentRunner.run(runRequest, onAgentEvent -> {
                JsonEvent jsonEvent = eventParser.parse(onAgentEvent);
                jsonEvent.claudeEvents().forEach(runPublisher::add);

                if (jsonEvent.runStats() != null) {
                    stats.accumulateAndGet(jsonEvent.runStats(), RunStats::combine);
                }
            });

            return RunEnded.finished(stats.get());
        } catch (AgentException exception) {
            return RunEnded.failed(exception.getMessage(), stats.get());
        } catch (InterruptedException exception) {
            return RunEnded.cancelled(stats.get());
        } catch (RuntimeException exception) {
            return RunEnded.failed("Unexpected error: " + exception, stats.get());
        }
    }

    private record Run(RunPublisher runPublisher, Thread thread) {}
}
