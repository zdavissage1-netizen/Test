import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from "react";

interface RouterContextValue {
  pathname: string;
  push: (href: string) => void;
  replace: (href: string) => void;
  back: () => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

function normalizePath(href: string): string {
  if (!href) return "/";
  try {
    const url = new URL(href, window.location.origin);
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return href.startsWith("/") ? href : `/${href}`;
  }
}

export function RouterProvider({ children }: { children: ReactNode }) {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== "undefined" ? window.location.pathname : "/",
  );

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const push = useCallback((href: string) => {
    if (typeof window === "undefined") return;
    const next = normalizePath(href);
    const nextUrl = new URL(next, window.location.origin);
    if (nextUrl.pathname !== window.location.pathname || nextUrl.search !== window.location.search) {
      window.history.pushState({}, "", next);
      setPathname(nextUrl.pathname);
    }
    if (nextUrl.hash) {
      const target = document.getElementById(nextUrl.hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: "smooth" });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const replace = useCallback((href: string) => {
    if (typeof window === "undefined") return;
    const next = normalizePath(href);
    const nextUrl = new URL(next, window.location.origin);
    window.history.replaceState({}, "", next);
    setPathname(nextUrl.pathname);
  }, []);

  const back = useCallback(() => {
    if (typeof window !== "undefined") window.history.back();
  }, []);

  const value = useMemo(
    () => ({ pathname, push, replace, back }),
    [pathname, push, replace, back],
  );

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useRouter() {
  const ctx = useContext(RouterContext);
  if (!ctx) {
    return {
      pathname: typeof window !== "undefined" ? window.location.pathname : "/",
      push: (href: string) => {
        if (typeof window !== "undefined") window.location.assign(href);
      },
      replace: (href: string) => {
        if (typeof window !== "undefined") window.location.replace(href);
      },
      back: () => {
        if (typeof window !== "undefined") window.history.back();
      },
    };
  }
  return ctx;
}

export function usePathname(): string {
  const ctx = useContext(RouterContext);
  return ctx ? ctx.pathname : typeof window !== "undefined" ? window.location.pathname : "/";
}

export interface LinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  href: string;
  replace?: boolean;
}

export function Link({ href, replace, onClick, target, ...rest }: LinkProps) {
  const router = useRouter();

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      target === "_blank"
    ) {
      return;
    }
    const isExternal = /^(https?:|mailto:|tel:)/i.test(href);
    if (isExternal) return;
    if (href.startsWith("#")) return;

    event.preventDefault();
    if (replace) router.replace(href);
    else router.push(href);
  };

  return <a href={href} target={target} onClick={handleClick} {...rest} />;
}

export default Link;
