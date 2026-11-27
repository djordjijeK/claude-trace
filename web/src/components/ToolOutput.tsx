import { useState } from "react";
import type { ToolResult } from "../run/types";

const PREVIEW_LINES = 7;
const PREVIEW_CHARS = 512;

export function ToolOutput({ result }: { result: ToolResult }) {
    const [expanded, setExpanded] = useState(false);

    const preview = result.content.split("\n").slice(0, PREVIEW_LINES).join("\n").slice(0, PREVIEW_CHARS);
    const isLong = preview.length < result.content.length;
    const hiddenLines = result.content.split("\n").length - preview.split("\n").length;

    return (
        <div className={result.isError ? "output output--error" : "output"}>
            <pre>{expanded || !isLong ? result.content || "(no output)" : preview}</pre>
            {isLong && (
                <button type="button" className="fold" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
                    {expanded ? "fold" : hiddenLines > 0 ? `${hiddenLines} more lines, folded` : "more, folded"}
                </button>
            )}
        </div>
    );
}
