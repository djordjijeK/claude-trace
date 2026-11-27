package io.github.djordjijek.claudetrace;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.util.List;
import java.util.concurrent.Executors;

import com.sun.net.httpserver.HttpServer;
import graphql.GraphQL;
import io.github.djordjijek.claudetrace.agent.AgentRunner;
import io.github.djordjijek.claudetrace.agent.ClaudeAgentRunner;
import io.github.djordjijek.claudetrace.agent.ReplayAgentRunner;
import io.github.djordjijek.claudetrace.api.GraphQlHandler;
import io.github.djordjijek.claudetrace.graphql.GraphQlApi;
import io.github.djordjijek.claudetrace.run.RunService;

public final class Main {
    private static final String HOST = "localhost";
    private static final String PATH = "/graphql";

    public static void main(String[] args) throws IOException {
        // --replay plays the runs in ../recordings instead of calling Claude: free and repeatable.
        boolean replay = List.of(args).contains("--replay");
        AgentRunner agentRunner = replay ? new ReplayAgentRunner() : new ClaudeAgentRunner();
        RunService runService = new RunService(agentRunner);
        GraphQL graphQL = GraphQlApi.create(runService);

        int port = Integer.parseInt(System.getenv().getOrDefault("PORT", "8080"));

        HttpServer server = HttpServer.create(new InetSocketAddress(HOST, port), 0);
        server.createContext(PATH, new GraphQlHandler(graphQL));
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        server.start();

        System.out.printf("Listening on http://%s:%d%s (%s mode)%n", HOST, port, PATH, replay ? "replay" : "live");
    }
}
