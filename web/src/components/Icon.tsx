const SHAPES = {
    plus: <path d="M12 5v14M5 12h14" />,
    send: <path d="M12 19V5M5 12l7-7 7 7" />,
    stop: <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />,
    replay: <path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" />,
};

/** A small line icon in the current text colour. Decorative: the text next to it says what it means. */
export function Icon({ name }: { name: keyof typeof SHAPES }) {
    return (
        <svg
            className="icon"
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {SHAPES[name]}
        </svg>
    );
}
