import { useEffect } from "react";
import { useLocation } from "react-router";

const publicPages = new Set(["/", "/oferty", "/metodologia"]);
const projectKey = import.meta.env.VITE_POSTHOG_PROJECT_KEY;
const apiHost = import.meta.env.VITE_POSTHOG_HOST;
const siteOrigin = import.meta.env.VITE_POSTHOG_SITE_ORIGIN;

let client: ReturnType<typeof loadClient> | undefined;
let lastPage: string | undefined;

function currentPublicPage() {
  const [pathname] = window.location.hash.slice(1).split(/[?#]/, 1);
  const route = pathname || "/";
  return publicPages.has(route) ? route : undefined;
}

async function loadClient() {
  const { default: posthog } = await import("posthog-js");
  return posthog.init(projectKey, {
    api_host: apiHost,
    persistence: "memory",
    person_profiles: "never",
    capture_pageview: false,
    capture_pageleave: false,
    autocapture: {
      dom_event_allowlist: ["click"],
      element_allowlist: ["a"],
      css_selector_allowlist: ['a[data-analytics="offers-link"]'],
    },
    mask_all_element_attributes: true,
    mask_all_text: true,
    disable_session_recording: true,
    disable_surveys: true,
    disable_external_dependency_loading: true,
    advanced_disable_flags: true,
    enable_heatmaps: false,
    capture_dead_clicks: false,
    capture_performance: false,
    disable_scroll_properties: true,
    before_send(event) {
      const route = currentPublicPage();
      const id = event?.properties?.distinct_id;
      if (!event || !route || typeof id !== "string") return null;
      const click = event.event === "$autocapture" && event.properties?.$event_type === "click";
      if (event.event !== "$pageview" && !click) return null;
      return {
        ...event,
        properties: {
          token: projectKey,
          distinct_id: id,
          $current_url: `${siteOrigin}/#${route}`,
          $process_person_profile: false,
          $geoip_disable: true,
          ...(click && { $event_type: "click", link_label: "Oferty" }),
        },
      };
    },
  });
}

export function EventScout() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (!projectKey || !apiHost || window.location.origin !== siteOrigin) return;
    if (!publicPages.has(pathname)) {
      lastPage = undefined;
      return;
    }

    let active = true;
    client ??= loadClient();
    void client
      .then((posthog) => {
        if (!active || lastPage === pathname) return;
        lastPage = pathname;
        posthog?.capture("$pageview");
      })
      .catch(() => {
        client = undefined;
      });

    return () => {
      active = false;
    };
  }, [pathname]);

  return null;
}
