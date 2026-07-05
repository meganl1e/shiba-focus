"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const APP_TITLE = "Shiba Focus";

function setFavicon(emoji: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.font = "26px serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(emoji, 16, 17);
  let link = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    document.head.appendChild(link);
  }
  link.href = canvas.toDataURL();
}

function restoreFavicon() {
  const link = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
  if (link) link.href = "/favicon.ico";
}

export function useNotifications() {
  const [permissionState, setPermissionState] = useState<NotificationPermission>(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return "default";
    return Notification.permission;
  });
  const flashInterval = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopFlash = useCallback(() => {
    if (flashInterval.current) {
      clearInterval(flashInterval.current);
      flashInterval.current = null;
    }
    document.title = APP_TITLE;
    restoreFavicon();
  }, []);

  // Stop flashing when the user returns to the tab.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") stopFlash();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      stopFlash();
    };
  }, [stopFlash]);

  const requestPermission = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "default") return;
    const result = await Notification.requestPermission();
    setPermissionState(result);
  }, []);

  const sendNotification = useCallback(
    (title: string, body: string, emoji = "🐾") => {
      // Always flash tab title + favicon so it works whether the tab is visible or not.
      stopFlash();
      setFavicon(emoji);
      let alt = true;
      flashInterval.current = setInterval(() => {
        document.title = alt ? `${emoji} ${title}` : APP_TITLE;
        alt = !alt;
      }, 1000);

      if (typeof window === "undefined" || !("Notification" in window)) return;
      if (Notification.permission !== "granted") return;
      new Notification(title, { body });
    },
    [stopFlash],
  );

  return { requestPermission, sendNotification, permissionState };
}
