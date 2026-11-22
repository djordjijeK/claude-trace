package io.github.djordjijek.claudetrace.agent;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;
import java.util.function.Consumer;
import java.util.stream.Stream;

import io.github.djordjijek.claudetrace.exceptions.AgentException;

public final class ReplayAgentRunner implements AgentRunner {
    private static final String EXTENSION = ".jsonl";
    private static final Path DEFAULT_RECORDINGS_DIRECTORY = Path.of("../recordings");
    private static final Duration DEFAULT_DELAY_BETWEEN_EVENTS = Duration.ofMillis(500);

    private final Path recordingsDirectory;
    private final Duration delayBetweenEvents;

    public ReplayAgentRunner() {
        this(DEFAULT_RECORDINGS_DIRECTORY, DEFAULT_DELAY_BETWEEN_EVENTS);
    }

    public ReplayAgentRunner(Path recordingsDirectory, Duration delayBetweenEvents) {
        this.recordingsDirectory = recordingsDirectory;
        this.delayBetweenEvents = delayBetweenEvents;
    }

    public List<String> recordingNames() {
        try (Stream<Path> files = Files.list(recordingsDirectory)) {
            return files.map(file -> file.getFileName().toString())
                    .filter(fileName -> fileName.endsWith(EXTENSION))
                    .map(fileName -> fileName.substring(0, fileName.length() - EXTENSION.length()))
                    .sorted()
                    .toList();
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }
    }

    @Override
    public void run(RunRequest runRequest, Consumer<String> onAgentEvent) throws AgentException, InterruptedException {
        String name = runRequest.prompt().strip();
        List<String> availableRecordings = recordingNames();

        if (!availableRecordings.contains(name)) {
            throw new AgentException("No recording named '%s'. Try one of: %s".formatted(name, String.join(", ", availableRecordings)));
        }

        for (String agentEvent : readEvents(recordingsDirectory.resolve(name + EXTENSION))) {
            onAgentEvent.accept(agentEvent);
            Thread.sleep(delayBetweenEvents);
        }
    }

    private static List<String> readEvents(Path file) throws AgentException {
        try {
            return Files.readAllLines(file);
        } catch (IOException exception) {
            throw new AgentException("Could not read recording " + file, exception);
        }
    }
}
