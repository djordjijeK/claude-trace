import { useState } from "react";
import type { ToolResult } from "../run/types";

const PREVIEW_LINES = 10;
const PREVIEW_CHARS = 512;

export function ToolOutput({ result }: { result: ToolResult }) {
    const [expanded, setExpanded] = useState(false);

    const lines = result.content.trim().split("\n");
    const preview = lines.slice(0, PREVIEW_LINES).join("\n").slice(0, PREVIEW_CHARS);
    const isLong = preview.length < result.content.length;
    const hiddenLines = lines.length - preview.split("\n").length;

    return (
        <div className={result.isError ? "output output--error" : "output"}>
            <pre>{(expanded ? result.content : preview) || "(no output)"}</pre>
            {isLong && (
                <button type="button" className="fold" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
                    {expanded ? "fold" : hiddenLines > 0 ? `${hiddenLines} more lines, folded` : "more, folded"}
                </button>
            )}
        </div>
    );
}
