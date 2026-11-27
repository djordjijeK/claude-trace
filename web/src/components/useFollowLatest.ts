import { useEffect, useRef } from "react";

const NEAR_BOTTOM_PX = 150;

export function useFollowLatest(content: unknown) {
    const following = useRef(true);

    useEffect(() => {
        const onScroll = () => {
            const distance = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
            following.current = distance < NEAR_BOTTOM_PX;
        };

        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []); 

    useEffect(() => {
        if (following.current) {
            window.scrollTo({ top: document.documentElement.scrollHeight });
        }
    }, [content]);
}
