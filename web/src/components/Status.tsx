import type { RunStatus } from "../run/run";
import type { CallStatus } from "../run/tree";

const LOOKS: Record<CallStatus | RunStatus, { mark: string; label: string }> = {
    DONE: { mark: "✓", label: "" },
    PENDING: { mark: "●", label: "pending" },
    ERROR: { mark: "✕", label: "error" },
    UNANSWERED: { mark: "–", label: "no result" },

    RUNNING: { mark: "●", label: "running" },
    FINISHED: { mark: "✓", label: "finished" },
    FAILED: { mark: "✕", label: "failed" },
    CANCELLED: { mark: "■", label: "stopped" },
};

export function Status({ status }: { status: CallStatus | RunStatus }) {
    const { mark, label } = LOOKS[status];

    return (
        <span className={`status status--${status.toLowerCase()}`} title={label || "done"}>
            <span aria-hidden="true">{mark}</span>
            {label && <span>{label}</span>}
        </span>
    );
}
