package io.github.djordjijek.claudetrace.run;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;
import java.util.concurrent.Flow.Publisher;
import java.util.concurrent.Flow.Subscriber;
import java.util.concurrent.SubmissionPublisher;

import io.github.djordjijek.claudetrace.event.RunEvent;
import io.github.djordjijek.claudetrace.event.RunEvent.RunEnded;

public final class RunPublisher implements Publisher<RunEvent> {
    private static final int BUFFER_CAPACITY = 1024;
    private static final Executor EXECUTOR = Executors.newVirtualThreadPerTaskExecutor();

    private final List<RunEvent> runEvents;
    private final List<SubmissionPublisher<RunEvent>> subscribers;
    private boolean ended;

    public RunPublisher() {
        this.runEvents = new ArrayList<>();
        this.subscribers = new ArrayList<>();
        this.ended = false;
    }

    public synchronized void add(RunEvent runEvent) {
        if (ended) {
            return;
        }

        runEvents.add(runEvent);
        subscribers.forEach(publisher -> publisher.submit(runEvent));
        subscribers.removeIf(publisher -> !publisher.hasSubscribers());
    }

    public synchronized void end(RunEnded lastEvent) {
        add(lastEvent);
        ended = true;

        subscribers.forEach(SubmissionPublisher::close);
        subscribers.clear();
    }

    @Override
    public synchronized void subscribe(Subscriber<? super RunEvent> subscriber) {
        SubmissionPublisher<RunEvent> publisher = new SubmissionPublisher<>(EXECUTOR, BUFFER_CAPACITY);
        publisher.subscribe(subscriber);

        runEvents.forEach(publisher::submit);

        if (ended) {
            publisher.close();
        } else {
            subscribers.add(publisher);
        }
    }
}
