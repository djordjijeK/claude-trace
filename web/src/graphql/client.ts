import { readSseEvents } from "./sse";

const ENDPOINT = "/graphql";

interface GraphQlResponse<T> {
    data?: T | null;
    errors?: { message: string }[];
}

export async function request<T>(query: string, variables: object = {}): Promise<T> {
    const response = await post(query, variables, "application/json");
    return unwrap<T>(await response.json());
}

export async function* subscribe<T>(query: string, variables: object, signal: AbortSignal): AsyncGenerator<T> {
    const response = await post(query, variables, "text/event-stream", signal);

    if (!response.body) {
        throw new Error("The server sent no response body");
    }

    for await (const { event, data } of readSseEvents(response.body)) {
        if (event === "complete") {
            return;
        }

        if (event === "next") {
            yield unwrap<T>(JSON.parse(data));
        }
    }
}

async function post(query: string, variables: object, accept: string, signal?: AbortSignal) {
    const response = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: accept },
        body: JSON.stringify({ query, variables }),
        signal,
    });

    if (!response.ok) {
        throw new Error(`The server responded with ${response.status}`);
    }

    return response;
}

function unwrap<T>({ data, errors }: GraphQlResponse<T>): T {
    if (errors?.length) {
        throw new Error(errors.map((error) => error.message).join("\n"));
    }

    return data as T;
}
