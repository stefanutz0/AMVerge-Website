import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
    FiArrowRight,
    FiBookOpen,
    FiBox,
    FiChevronDown,
    FiClock,
    FiGlobe,
    FiHelpCircle,
    FiHome,
    FiLayers,
    FiMenu,
    FiTerminal,
    FiX,
} from "react-icons/fi";
import DownloadDropdown from "./DownloadDropdown";
import "../../css/navbar.css";

interface NavSubItem {
    to: string;
    label: string;
    desc: string;
}

const productItems: NavSubItem[] = [
    { to: "/features", label: "Features", desc: "Scene detection, upscaling & depth" },
    { to: "/cli", label: "CLI", desc: "Command-line batch processing" },
    { to: "/extension", label: "AE Extension", desc: "After Effects workflow panel" },
];

const resourceItems: NavSubItem[] = [
    { to: "/faq", label: "FAQ", desc: "Common questions & answers" },
    { to: "/changelog", label: "Changelog", desc: "Releases & version history" },
    { to: "/translate", label: "Translate", desc: "Help localize AMVerge" },
];

const mobileProductLinks: { to: string; label: string; end?: boolean; badge?: string; icon: typeof FiHome }[] = [
    { to: "/", label: "Home", end: true, icon: FiHome },
    { to: "/features", label: "Features", icon: FiLayers },
    { to: "/cli", label: "CLI", icon: FiTerminal },
    { to: "/extension", label: "AE Extension", icon: FiBox },
];

const mobileResourceLinks = [
    { to: "/docs", label: "Docs", icon: FiBookOpen },
    { to: "/faq", label: "FAQ", icon: FiHelpCircle },
    { to: "/changelog", label: "Changelog", icon: FiClock },
    { to: "/translate", label: "Translate", icon: FiGlobe },
];

let hiddenCache = false;
let scrolledCache = false;
let currentHue = 120;
const scrollListeners = new Set<() => void>();

function onWindowScroll() {
    const y = window.scrollY;
    const nextScrolled = y > 50;
    const nextHidden = y > 64;
    if (nextHidden !== hiddenCache || nextScrolled !== scrolledCache) {
        hiddenCache = nextHidden;
        scrolledCache = nextScrolled;
        scrollListeners.forEach((fn) => fn());
    }
}

function subscribeScroll(cb: () => void) {
    if (scrollListeners.size === 0) {
        window.addEventListener("scroll", onWindowScroll, { passive: true });
    }
    scrollListeners.add(cb);
    return () => {
        scrollListeners.delete(cb);
        if (scrollListeners.size === 0) {
            window.removeEventListener("scroll", onWindowScroll);
        }
    };
}

function getScrolledSnapshot() {
    scrolledCache = window.scrollY > 50;
    return scrolledCache;
}

function getHiddenSnapshot() {
    hiddenCache = window.scrollY > 64;
    return hiddenCache;
}

export default function Navbar() {
    const location = useLocation();
    const onHome = location.pathname === "/";
    const navRef = useRef<HTMLElement>(null);
    const navHeightRef = useRef<number>(64);

    const windowScrolled = useSyncExternalStore(
        subscribeScroll,
        getScrolledSnapshot,
        () => false,
    );
    const scrollHidden = useSyncExternalStore(
        subscribeScroll,
        getHiddenSnapshot,
        () => false,
    );
    const scrolled = !onHome || windowScrolled;

    const [menuOpenPath, setMenuOpenPath] = useState<string | null>(null);
    const [openGroupState, setOpenGroupState] = useState<{
        id: string;
        path: string;
    } | null>(null);
    const [downloadOpen, setDownloadOpen] = useState(false);

    const menuOpen = menuOpenPath === location.pathname;
    const openGroup =
        openGroupState && openGroupState.path === location.pathname
            ? openGroupState.id
            : null;

    useEffect(() => {
        const root = document.documentElement;
        const reduced = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
        ).matches;

        if (reduced) {
            root.style.setProperty("--accent", "hsl(120, 100%, 50%)");
            root.style.setProperty("--hue", "120");
            return;
        }

        let rafId = 0;
        let lastTime = performance.now();
        let lastPaint = 0;

        const tick = (now: number) => {
            const dt = (now - lastTime) / 1000;
            lastTime = now;
            currentHue = (currentHue + dt * 24) % 360;

            if (now - lastPaint >= 33) {
                lastPaint = now;
                const rounded = currentHue.toFixed(1);
                root.style.setProperty("--accent", `hsl(${rounded}, 100%, 50%)`);
                root.style.setProperty("--hue", rounded);
            }

            rafId = window.requestAnimationFrame(tick);
        };

        const start = () => {
            if (!rafId) {
                lastTime = performance.now();
                rafId = window.requestAnimationFrame(tick);
            }
        };

        const stop = () => {
            if (rafId) {
                window.cancelAnimationFrame(rafId);
                rafId = 0;
            }
        };

        const onVisibility = () => {
            if (document.hidden) stop();
            else start();
        };

        start();
        document.addEventListener("visibilitychange", onVisibility);
        return () => {
            stop();
            document.removeEventListener("visibilitychange", onVisibility);
        };
    }, []);

    useEffect(() => {
        if (!openGroup && !menuOpen) return;

        const onPointerDown = (e: PointerEvent) => {
            if (navRef.current && !navRef.current.contains(e.target as Node)) {
                setOpenGroupState(null);
                setMenuOpenPath(null);
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setOpenGroupState(null);
                setMenuOpenPath(null);
            }
        };

        document.addEventListener("pointerdown", onPointerDown);
        document.addEventListener("keydown", onKeyDown);
        return () => {
            document.removeEventListener("pointerdown", onPointerDown);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [openGroup, menuOpen]);

    useEffect(() => {
        if (!menuOpen) return;
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const mq = window.matchMedia("(min-width: 961px)");
        const onResize = (e: MediaQueryListEvent) => {
            if (e.matches) setMenuOpenPath(null);
        };
        mq.addEventListener("change", onResize);
        return () => {
            document.body.style.overflow = prev;
            mq.removeEventListener("change", onResize);
        };
    }, [menuOpen]);

    const pinnedOpen = menuOpen || Boolean(openGroup) || downloadOpen;
    const isHidden = scrollHidden && !pinnedOpen;

    useEffect(() => {
        const measure = () => {
            if (navRef.current) {
                navHeightRef.current = navRef.current.offsetHeight || 64;
            }
        };
        measure();
        window.addEventListener("resize", measure, { passive: true });
        return () => window.removeEventListener("resize", measure);
    }, []);

    useEffect(() => {
        const el = navRef.current;
        if (!el) return;

        const syncTransform = () => {
            if (pinnedOpen) {
                el.style.transform = "translate3d(0, 0, 0)";
                el.style.opacity = "1";
                return;
            }
            const h = navHeightRef.current || 64;
            const y = Math.min(Math.max(window.scrollY, 0), h);
            const progress = y / h;
            el.style.transform = `translate3d(0, ${-y}px, 0)`;
            el.style.opacity = String(1 - progress);
        };

        syncTransform();
        window.addEventListener("scroll", syncTransform, { passive: true });
        return () => window.removeEventListener("scroll", syncTransform);
    }, [pinnedOpen]);

    const isProductActive = productItems.some((item) =>
        location.pathname.startsWith(item.to),
    );
    const isResourceActive = resourceItems.some((item) =>
        location.pathname.startsWith(item.to),
    );

    function toggleGroup(id: string) {
        setOpenGroupState((prev) =>
            prev && prev.id === id && prev.path === location.pathname
                ? null
                : { id, path: location.pathname },
        );
    }

    return (
        <>
            {menuOpen && (
                <div
                    className="nav-backdrop"
                    aria-hidden="true"
                    onClick={() => setMenuOpenPath(null)}
                />
            )}
            <nav
                ref={navRef}
                className={`site-nav ${scrolled || menuOpen ? "nav-scrolled" : ""} ${isHidden ? "nav-hidden" : ""}`}
                aria-hidden={isHidden}
                inert={isHidden}
            >
                <div className="nav-content">
                    <div className="nav-brand">
                        <NavLink to="/" className="nav-logo">
                            <span>AMV</span>erge
                        </NavLink>
                    </div>

                    <div className="nav-links">
                        <NavLink
                            to="/"
                            end
                            className={({ isActive }) =>
                                `nav-page ${isActive ? "nav-active" : ""}`
                            }
                        >
                            Home
                        </NavLink>

                        <div
                            className={`nav-group ${openGroup === "product" ? "is-open" : ""}`}
                        >
                            <button
                                type="button"
                                className={`nav-page nav-group-trigger ${isProductActive ? "nav-active" : ""}`}
                                aria-haspopup="menu"
                                aria-expanded={openGroup === "product"}
                                onClick={() => toggleGroup("product")}
                            >
                                <span>Product</span>
                                <FiChevronDown
                                    className="nav-group-chevron"
                                    aria-hidden="true"
                                />
                            </button>
                            {openGroup === "product" && (
                                <div className="nav-group-menu" role="menu">
                                    {productItems.map((item) => (
                                        <NavLink
                                            key={item.to}
                                            to={item.to}
                                            role="menuitem"
                                            className={({ isActive }) =>
                                                `nav-group-item ${isActive ? "nav-active" : ""}`
                                            }
                                            onClick={() => setOpenGroupState(null)}
                                        >
                                            <span className="nav-group-item-title">
                                                {item.label}
                                            </span>
                                            <span className="nav-group-item-desc">
                                                {item.desc}
                                            </span>
                                        </NavLink>
                                    ))}
                                </div>
                            )}
                        </div>

                        <NavLink
                            to="/docs"
                            className={({ isActive }) =>
                                `nav-page ${isActive ? "nav-active" : ""}`
                            }
                        >
                            Docs
                        </NavLink>

                        <div
                            className={`nav-group ${openGroup === "resources" ? "is-open" : ""}`}
                        >
                            <button
                                type="button"
                                className={`nav-page nav-group-trigger ${isResourceActive ? "nav-active" : ""}`}
                                aria-haspopup="menu"
                                aria-expanded={openGroup === "resources"}
                                onClick={() => toggleGroup("resources")}
                            >
                                <span>Resources</span>
                                <FiChevronDown
                                    className="nav-group-chevron"
                                    aria-hidden="true"
                                />
                            </button>
                            {openGroup === "resources" && (
                                <div className="nav-group-menu" role="menu">
                                    {resourceItems.map((item) => (
                                        <NavLink
                                            key={item.to}
                                            to={item.to}
                                            role="menuitem"
                                            className={({ isActive }) =>
                                                `nav-group-item ${isActive ? "nav-active" : ""}`
                                            }
                                            onClick={() => setOpenGroupState(null)}
                                        >
                                            <span className="nav-group-item-title">
                                                {item.label}
                                            </span>
                                            <span className="nav-group-item-desc">
                                                {item.desc}
                                            </span>
                                        </NavLink>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="nav-right">
                        <div className="nav-actions">
                            <DownloadDropdown
                                buttonClassName="nav-download"
                                align="right"
                                onOpenChange={setDownloadOpen}
                            />
                        </div>

                        <button
                            type="button"
                            className="nav-toggle"
                            aria-label="Toggle menu"
                            aria-expanded={menuOpen}
                            aria-controls="nav-mobile-drawer"
                            onClick={() =>
                                setMenuOpenPath((prev) =>
                                    prev === location.pathname
                                        ? null
                                        : location.pathname,
                                )
                            }
                        >
                            {menuOpen ? <FiX size={24} /> : <FiMenu size={24} />}
                        </button>
                    </div>
                </div>

                <div
                    id="nav-mobile-drawer"
                    className={`nav-mobile-drawer ${menuOpen ? "is-open" : ""}`}
                    aria-hidden={!menuOpen}
                    inert={!menuOpen}
                >
                    <div className="nav-mobile-inner">
                        <div className="nav-mobile-primary">
                            {mobileProductLinks.map((p) => {
                                const Icon = p.icon;
                                return (
                                    <NavLink
                                        key={p.to}
                                        to={p.to}
                                        end={p.end}
                                        className={({ isActive }) =>
                                            `nav-mobile-display-link ${isActive ? "nav-active" : ""}`
                                        }
                                        onClick={() => setMenuOpenPath(null)}
                                    >
                                        <Icon size={17} className="nav-mobile-icon" aria-hidden="true" />
                                        <span>{p.label}</span>
                                        {p.badge && (
                                            <span className="nav-mobile-badge">{p.badge}</span>
                                        )}
                                        <FiArrowRight
                                            size={17}
                                            className="nav-mobile-arrow"
                                            aria-hidden="true"
                                        />
                                    </NavLink>
                                );
                            })}
                        </div>

                        <div className="nav-mobile-divider" />

                        <div className="nav-mobile-group">
                            <span className="nav-mobile-heading">Resources</span>
                            <div className="nav-mobile-grid">
                                {mobileResourceLinks.map((p) => {
                                    const Icon = p.icon;
                                    return (
                                        <NavLink
                                            key={p.to}
                                            to={p.to}
                                            className={({ isActive }) =>
                                                `nav-mobile-res-link ${isActive ? "nav-active" : ""}`
                                            }
                                            onClick={() => setMenuOpenPath(null)}
                                        >
                                            <Icon size={14} aria-hidden="true" />
                                            <span>{p.label}</span>
                                        </NavLink>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="nav-mobile-footer">
                            <DownloadDropdown
                                buttonClassName="nav-download nav-mobile-download"
                                align="center"
                                placement="up"
                                onOpenChange={setDownloadOpen}
                                onDownloaded={() => setMenuOpenPath(null)}
                            />
                        </div>
                    </div>
                </div>
            </nav>
        </>
    );
}
