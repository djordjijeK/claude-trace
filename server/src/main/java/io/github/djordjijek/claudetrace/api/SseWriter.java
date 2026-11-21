package io.github.djordjijek.claudetrace.api;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

final class SseWriter {
    private final OutputStream outputStream;

    SseWriter(OutputStream outputStream) {
        this.outputStream = outputStream;
    }

    void send(String event, String data) throws IOException {
        StringBuilder frame = new StringBuilder("event: ").append(event).append("\n");
        
        for (String line : data.split("\n")) {
            frame.append("data: ").append(line).append("\n");
        }

        frame.append("\n");

        outputStream.write(frame.toString().getBytes(StandardCharsets.UTF_8));
        outputStream.flush();
    }
}
