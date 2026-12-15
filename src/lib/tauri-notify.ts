"use client";

export interface PushPayload {
  title: string;
  body: string;
  severity?: "info" | "warning" | "danger" | "success";
  actionUrl?: string;
}

declare global {
  interface Window {
    __TAURI_INTERNALS__?: {
      invoke: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
    };
    __TAURI__?: {
      core?: {
        invoke: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
      };
    };
  }
}

export function isTauriRuntime(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(window.__TAURI_INTERNALS__ || window.__TAURI__);
}

export function getNotificationPermissionState(): "granted" | "denied" | "default" | "unsupported" {
  if (typeof window === "undefined") return "unsupported";
  if (isTauriRuntime()) return "granted";
  if (!("Notification" in window)) return "unsupported";
  return Notification.permission;
}

export async function requestPushPermission(): Promise<"granted" | "denied" | "default" | "unsupported"> {
  if (typeof window === "undefined") return "unsupported";

  if (isTauriRuntime()) {
    try {
      const invoke = window.__TAURI_INTERNALS__?.invoke || window.__TAURI__?.core?.invoke;
      if (invoke) {
        const res = await invoke("plugin:notification|request_permission");
        return res === "granted" ? "granted" : "default";
      }
    } catch {
      return "default";
    }
    return "granted";
  }

  if (!("Notification" in window)) return "unsupported";
  try {
    return await Notification.requestPermission();
  } catch {
    return "denied";
  }
}

export async function sendNativeOrWebPush(payload: PushPayload): Promise<{
  deliveredVia: "tauri-native" | "web-notification" | "in-app-only";
}> {
  if (typeof window === "undefined") {
    return { deliveredVia: "in-app-only" };
  }

  // 1. Tauri 2.0 Android / Desktop native notification plugin bridge
  if (isTauriRuntime()) {
    try {
      const invoke = window.__TAURI_INTERNALS__?.invoke || window.__TAURI__?.core?.invoke;
      if (invoke) {
        await invoke("plugin:notification|notify", {
          options: {
            title: payload.title,
            body: payload.body,
          },
        });
        return { deliveredVia: "tauri-native" };
      }
    } catch (e) {
      console.warn("[Tauri Notify] Fallback to web notification:", e);
    }
  }

  // 2. Standard Browser / Android WebView Notification API
  if ("Notification" in window && Notification.permission === "granted") {
    try {
      new Notification(payload.title, {
        body: payload.body,
        icon: "/images/app-icon.png",
        tag: `hamyon-ai-${Date.now()}`,
      });
      return { deliveredVia: "web-notification" };
    } catch {
      return { deliveredVia: "in-app-only" };
    }
  }

  return { deliveredVia: "in-app-only" };
}
