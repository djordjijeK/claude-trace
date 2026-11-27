package io.github.djordjijek.claudetrace.agent;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.FutureTask;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;

import io.github.djordjijek.claudetrace.exceptions.AgentException;

public final class ClaudeAgentRunner implements AgentRunner {
    private static final Path DEFAULT_RUNS_DIRECTORY = Path.of("runs");

    private final Path runsDirectory;

    public ClaudeAgentRunner() {
        this(DEFAULT_RUNS_DIRECTORY);
    }

    public ClaudeAgentRunner(Path runsDirectory) {
        this.runsDirectory = runsDirectory.toAbsolutePath();
    }

    @Override
    public void run(RunRequest runRequest, Consumer<String> onAgentEvent) throws AgentException, InterruptedException {
        try {
            Files.createDirectories(runsDirectory);

            Path errorLog = Files.createTempFile("claude-", ".stderr");
            try {
                runProcess(runRequest, errorLog, onAgentEvent);
            } finally {
                Files.deleteIfExists(errorLog);
            }
        } catch (IOException exception) {
            throw new AgentException("Could not run claude: " + exception.getMessage(), exception);
        }
    }

    private void runProcess(RunRequest runRequest, Path errorLog, Consumer<String> onAgentEvent) throws IOException, InterruptedException, AgentException {
        Process process = new ProcessBuilder(command(runRequest))
                .directory(runsDirectory.toFile())
                .redirectError(errorLog.toFile())
                .start();

        FutureTask<Void> output = new FutureTask<>(() -> forwardOutput(process, onAgentEvent));
        Thread.ofVirtual().name("claude-stdout").start(output);

        try {
            sendPrompt(process, runRequest.prompt());
            output.get();

            int exitCode = process.waitFor();
            if (exitCode != 0) {
                String reason = Files.readString(errorLog).strip();
                throw new AgentException("claude exited with code %d: %s".formatted(exitCode, reason));
            }
        } catch (ExecutionException exception) {
            if (exception.getCause() instanceof RuntimeException bug) {
                throw bug;
            }

            throw new AgentException("Lost claude's output: " + exception.getCause().getMessage(), exception.getCause());
        } finally {
            process.destroy();

            if (!process.waitFor(5, TimeUnit.SECONDS)) {
                process.destroyForcibly();
            }
        }
    }

    private static List<String> command(RunRequest runRequest) {
        List<String> command = new ArrayList<>(List.of(
                "claude", "-p",
                "--model", "haiku",
                "--output-format", "stream-json",
                "--verbose",
                "--dangerously-skip-permissions"));

        if (runRequest.sessionId() != null) {
            command.addAll(List.of("--resume", runRequest.sessionId()));
        }

        return command;
    }

    private static void sendPrompt(Process process, String prompt) throws IOException {
        try (OutputStream stdin = process.getOutputStream()) {
            stdin.write(prompt.getBytes(StandardCharsets.UTF_8));
        }
    }

    private static Void forwardOutput(Process process, Consumer<String> onAgentEvent) throws IOException {
        try (BufferedReader stdout = process.inputReader(StandardCharsets.UTF_8)) {
            String line;
            while ((line = stdout.readLine()) != null) {
                onAgentEvent.accept(line);
            }
        }

        return null;
    }
}
