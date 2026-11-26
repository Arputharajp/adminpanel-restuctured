import { useEffect, useRef, useState } from 'react';
export function useHashRoute() {
    const read = () => window.location.hash.replace(/^#/, '') || '/';
    const [path, setPath] = useState(read);
    useEffect(() => {
        const onChange = () => setPath(read());
        window.addEventListener('hashchange', onChange);
        return () => window.removeEventListener('hashchange', onChange);
    }, []);
    return path;
}
export function useOutside(open, close) {
    const ref = useRef(null);
    useEffect(() => {
        if (!open)
            return;
        const onDown = (e) => {
            if (ref.current && !ref.current.contains(e.target))
                close();
        };
        const onKey = (e) => {
            if (e.key === 'Escape')
                close();
        };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onDown);
            document.removeEventListener('keydown', onKey);
        };
    }, [open, close]);
    return ref;
}
export function useTheme() {
    const [dark, setDark] = useState(() => {
        try {
            return localStorage.getItem('hg-theme') === 'dark';
        }
        catch {
            return false;
        }
    });
    useEffect(() => {
        document.documentElement.classList.toggle('dark', dark);
        try {
            localStorage.setItem('hg-theme', dark ? 'dark' : 'light');
        }
        catch {
            /* storage unavailable */
        }
    }, [dark]);
    return [dark, setDark];
}
