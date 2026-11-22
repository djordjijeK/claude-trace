package io.github.djordjijek.claudetrace.graphql;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

import graphql.GraphQL;
import graphql.schema.DataFetchingEnvironment;
import graphql.schema.GraphQLSchema;
import graphql.schema.TypeResolver;
import graphql.schema.idl.RuntimeWiring;
import graphql.schema.idl.SchemaGenerator;
import graphql.schema.idl.SchemaParser;
import graphql.schema.idl.TypeDefinitionRegistry;
import io.github.djordjijek.claudetrace.agent.RunRequest;
import io.github.djordjijek.claudetrace.run.RunService;

public final class GraphQlApi {
    private static final String SCHEMA_RESOURCE = "/schema.graphqls";
    private static final TypeResolver BY_CLASS_NAME = env -> env.getSchema().getObjectType(env.getObject().getClass().getSimpleName());

    private GraphQlApi() {}

    public static GraphQL create(RunService runService) {
        RuntimeWiring runtimeWiring = RuntimeWiring.newRuntimeWiring()
                .type("Query", type -> type
                        .dataFetcher("recordings", env -> runService.recordingNames()))
                .type("Mutation", type -> type
                        .dataFetcher("startRun", env -> runService.start(toRunRequest(env)))
                        .dataFetcher("cancelRun", env -> runService.cancel(env.getArgument("runId"))))
                .type("Subscription", type -> type
                        .dataFetcher("runEvents", env -> runService.events(env.getArgument("runId"))))
                .type("RunEvent", type -> type.typeResolver(BY_CLASS_NAME))
                .type("ClaudeEvent", type -> type.typeResolver(BY_CLASS_NAME))
                .build();

        GraphQLSchema schema = new SchemaGenerator().makeExecutableSchema(readSchema(), runtimeWiring);

        return GraphQL.newGraphQL(schema).build();
    }

    private static RunRequest toRunRequest(DataFetchingEnvironment env) {
        Map<String, String> input = env.getArgument("input");
        return new RunRequest(input.get("prompt"), input.get("sessionId"));
    }

    private static TypeDefinitionRegistry readSchema() {
        try (InputStream schema = GraphQlApi.class.getResourceAsStream(SCHEMA_RESOURCE)) {
            return new SchemaParser().parse(new String(schema.readAllBytes(), StandardCharsets.UTF_8));
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }
    }
}
