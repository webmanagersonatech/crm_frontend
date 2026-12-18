"use client";

import { useEffect } from "react";

/**
 * Global session guard for EVERY page and sub-page.
 *
 * Any 401 (token invalid / not authorized / session expired) coming back
 * from our own API clears the stored login and sends the user to the
 * login page. Works for every axios instance and fetch call because it
 * hooks XMLHttpRequest and fetch directly.
 */
const PUBLIC_PATHS = ["/", "/forgot-password"];

export default function AuthSessionGuard() {
  useEffect(() => {
    const w = window as any;
    if (w.__authSessionGuardInstalled) return;
    w.__authSessionGuardInstalled = true;

    const apiBase = process.env.NEXT_PUBLIC_API_URL || "";
    let apiOrigin = "";
    try {
      apiOrigin = apiBase ? new URL(apiBase).origin : "";
    } catch {
      apiOrigin = "";
    }

    const isOurApi = (url: string) => {
      try {
        const u = new URL(url, window.location.href);
        return apiOrigin
          ? u.origin === apiOrigin
          : u.origin === window.location.origin;
      } catch {
        return false;
      }
    };

    let redirecting = false;
    const forceLogin = () => {
      if (redirecting) return;
      if (PUBLIC_PATHS.includes(window.location.pathname)) return;
      // Only when the user was logged in (a wrong-password 401 must not loop)
      if (!localStorage.getItem("token")) return;
      redirecting = true;
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      localStorage.removeItem("role");
      window.location.replace("/");
    };

    // ---- XMLHttpRequest (axios) ----
    const origOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (
      this: XMLHttpRequest,
      method: string,
      url: string | URL,
      ...rest: any[]
    ) {
      const target = String(url);
      this.addEventListener("load", () => {
        if (this.status === 401 && isOurApi(target)) forceLogin();
      });
      return (origOpen as any).call(this, method, url, ...rest);
    } as any;

    // ---- fetch ----
    const origFetch = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const res = await origFetch(input, init);
      const target =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : (input as Request).url;
      if (res.status === 401 && isOurApi(target)) forceLogin();
      return res;
    };
  }, []);

  return null;
}
