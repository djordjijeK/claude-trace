package io.github.djordjijek.claudetrace.api;

import java.util.Optional;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.Flow.Publisher;
import java.util.concurrent.Flow.Subscriber;
import java.util.concurrent.Flow.Subscription;

final class BlockingSubscriber<T> implements Subscriber<T>, AutoCloseable {

    private final BlockingQueue<Signal<T>> signals;
    private final CompletableFuture<Subscription> subscription;

    BlockingSubscriber(Publisher<T> publisher) {
        this.signals = new LinkedBlockingQueue<>();
        this.subscription = new CompletableFuture<>();

        publisher.subscribe(this);
    }

    Optional<T> next() throws InterruptedException {
        return switch (signals.take()) {
            case Item<T>(T value) -> {
                subscription.join().request(1);
                yield Optional.of(value);
            }
            case Completed<T>() -> Optional.empty();
            case Failed<T>(Throwable error) -> throw new CompletionException(error);
        };
    }

    @Override
    public void onSubscribe(Subscription subscription) {
        this.subscription.complete(subscription);
        subscription.request(1);
    }

    @Override
    public void onNext(T item) {
        signals.add(new Item<>(item));
    }

    @Override
    public void onError(Throwable error) {
        signals.add(new Failed<>(error));
    }

    @Override
    public void onComplete() {
        signals.add(new Completed<>());
    }

    @Override
    public void close() {
        subscription.thenAccept(Subscription::cancel);
    }

    private sealed interface Signal<T> permits Item, Completed, Failed { }

    private record Item<T>(T value) implements Signal<T> { }

    private record Completed<T>() implements Signal<T> { }

    private record Failed<T>(Throwable error) implements Signal<T> { }
}
