package io.github.djordjijek.claudetrace.agent;

import java.util.function.Consumer;

import io.github.djordjijek.claudetrace.exceptions.AgentException;

public interface AgentRunner {
    void run(RunRequest runRequest, Consumer<String> onAgentEvent) throws AgentException, InterruptedException;
}
