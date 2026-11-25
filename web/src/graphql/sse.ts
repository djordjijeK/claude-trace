export interface SseEvent {
    event: string;
    data: string;
}

export async function* readSseEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<SseEvent> {
    const bodyStreamReader = body.getReader();
    const decoder = new TextDecoder();

    let buffer = "";
    try {
        while (true) {
            const { value, done } = await bodyStreamReader.read();
            if (done) {
                return;
            }

            buffer += decoder.decode(value, { stream: true });

            let end: number;
            while ((end = buffer.indexOf("\n\n")) !== -1) {
                yield parseEvent(buffer.slice(0, end));
                buffer = buffer.slice(end + 2);
            }
        }
    } finally {
        bodyStreamReader.cancel().catch(() => {});
    }
}

function parseEvent(text: string): SseEvent {
    let event = "";

    const data: string[] = [];
    for (const line of text.split("\n")) {
        const colon = line.indexOf(":");
        if (colon <= 0) {
            continue;
        }

        const field = line.slice(0, colon);
        const value = line.slice(colon + 1).replace("/^ /", "");

        if (field === "event") {
            event = value;
        }

        if (field == "data") {
            data.push(value);
        }
    }

    return {
        event: event,
        data: data.join("\n"),
    };
}
