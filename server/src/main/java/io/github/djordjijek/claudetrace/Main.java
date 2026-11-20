package io.github.djordjijek.claudetrace;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Flow;

import org.reactivestreams.FlowAdapters;

import graphql.ExecutionInput;
import graphql.ExecutionResult;
import graphql.GraphQL;
import io.github.djordjijek.claudetrace.agent.ReplayRunner;
import io.github.djordjijek.claudetrace.agent.RunRequest;
import io.github.djordjijek.claudetrace.graphql.GraphQlApi;
import io.github.djordjijek.claudetrace.run.RunService;

public final class Main {

    public static void main(String[] args) throws InterruptedException {
        ReplayRunner replayRunner = new ReplayRunner();
        RunService runService = new RunService(replayRunner);

        GraphQL graphQL = GraphQlApi.create(runService, replayRunner::recordingNames);
        
        String runId = runService.start(new RunRequest("fix-tests", null));

        ExecutionResult executionResult = graphQL.execute(ExecutionInput.newExecutionInput()
                .query("subscription ($id: ID!) { runEvents(runId: $id) { __typename ... on AgentText { text } ... on RunEnded { status } } }")
                .variables(Map.of("id", runId)));

        System.out.println(executionResult);
        org.reactivestreams.Publisher<ExecutionResult> results = executionResult.getData();
        CountDownLatch done = new CountDownLatch(1);

        FlowAdapters.toFlowPublisher(results).subscribe(new Flow.Subscriber<ExecutionResult>() {
            @Override
            public void onSubscribe(Flow.Subscription subscription) {
                subscription.request(Long.MAX_VALUE);
            }

            @Override
            public void onNext(ExecutionResult item) {
                System.out.println(item.getData().toString());
            }

            @Override
            public void onError(Throwable throwable) {
                throwable.printStackTrace();
                done.countDown();
            }

            @Override
            public void onComplete() {
                done.countDown();
            }
        });

        done.await();
    }
}
