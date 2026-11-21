package io.github.djordjijek.claudetrace.api;

import java.io.IOException;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.Flow;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import graphql.ExecutionInput;
import graphql.ExecutionResult;
import graphql.GraphQL;
import org.reactivestreams.FlowAdapters;
import org.reactivestreams.Publisher;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;


public final class GraphQlHandler implements HttpHandler {
    

    private record GraphQlRequest(String query, String operationName, Map<String, Object> variables) {

        GraphQlRequest {
            variables = variables == null ? Map.of() : variables;
        }

    }
    
    private final GraphQL graphQL;
    private final JsonMapper json;

    public GraphQlHandler(GraphQL graphQL) {
        this.graphQL = graphQL;
        this.json = JsonMapper.shared();
    }

    @Override
    public void handle(HttpExchange httpExchange) throws IOException {
        try (httpExchange) {
            if (!httpExchange.getRequestMethod().equals("POST")) {
                httpExchange.sendResponseHeaders(405, -1);
                return;
            }

            GraphQlRequest graphQlRequest;
            try {
                graphQlRequest = json.readValue(httpExchange.getRequestBody(), GraphQlRequest.class);
            } catch (JacksonException exception) {
                httpExchange.sendResponseHeaders(400, -1);
                return;
            }

            ExecutionResult executionResult = graphQL.execute(ExecutionInput.newExecutionInput()
                    .query(graphQlRequest.query())
                    .operationName(graphQlRequest.operationName())
                    .variables(graphQlRequest.variables()));

            if (acceptsEventStream(httpExchange)) {
                eventStreamResponse(httpExchange, executionResult);
            } else {
                jsonResponse(httpExchange, executionResult);
            }
        }
    }

    private static boolean acceptsEventStream(HttpExchange httpExchange) {
        String accept = httpExchange.getRequestHeaders().getFirst("Accept");

        return accept != null && accept.contains("text/event-stream");
    }

    private void jsonResponse(HttpExchange httpExchange, ExecutionResult executionResult) throws IOException {
        byte[] body = json.writeValueAsBytes(executionResult.toSpecification());

        httpExchange.getResponseHeaders().set("Content-Type", "application/json");
        httpExchange.sendResponseHeaders(200, body.length);
        httpExchange.getResponseBody().write(body);
    }

    private void eventStreamResponse(HttpExchange httpExchange, ExecutionResult executionResult) throws IOException {
        httpExchange.getResponseHeaders().set("Content-Type", "text/event-stream; charset=utf-8");
        httpExchange.getResponseHeaders().set("Cache-Control", "no-cache");
        httpExchange.sendResponseHeaders(200, 0);

        SseWriter sseWriter = new SseWriter(httpExchange.getResponseBody());

        if (executionResult.getData() instanceof Publisher<?> publisher) {
            try (BlockingSubscriber<ExecutionResult> results = new BlockingSubscriber<>(asFlow(publisher))) {
                Optional<ExecutionResult> result;

                while ((result = results.next()).isPresent()) {
                    sseWriter.send("next", json.writeValueAsString(result.get().toSpecification()));
                }
            } catch (InterruptedException exception) {
                Thread.currentThread().interrupt();
                return;
            }
        } else {
            sseWriter.send("next", json.writeValueAsString(executionResult.toSpecification()));
        }

        sseWriter.send("complete", "");
    }

    @SuppressWarnings("unchecked")
    private static Flow.Publisher<ExecutionResult> asFlow(Publisher<?> publisher) {
        return FlowAdapters.toFlowPublisher((Publisher<ExecutionResult>) publisher);
    }
}
