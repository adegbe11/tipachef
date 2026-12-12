import { many, query } from "./db";

/**
 * Push notifications to a chef's phones through Expo's push service.
 *
 * The app registers each device in device_tokens with a switch per kind.
 * A failed push never fails the request that caused it: a tip that is paid
 * for is recorded whether or not the phone hears about it.
 */
export type PushKind = "tips" | "bookings";

const EXPO_TOKEN = /^Expo(nent)?PushToken\[.+\]$/;

export async function notifyChef(
  chefId: string,
  kind: PushKind,
  title: string,
  body: string,
  data: Record<string, string> = {},
): Promise<void> {
  try {
    const rows = await many<{ token: string; tips: boolean; bookings: boolean }>(
      "select token, tips, bookings from device_tokens where user_id = $1", [chefId]);

    const tokens = rows
      .filter((r) => r[kind] !== false && EXPO_TOKEN.test(String(r.token)))
      .map((r) => String(r.token));
    if (tokens.length === 0) return;

    const res = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(process.env.EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` } : {}),
      },
      body: JSON.stringify(tokens.map((to) => ({ to, title, body, data, sound: "default" }))),
    });

    // Forget phones Expo says are gone, so the list does not rot.
    const json = (await res.json().catch(() => null)) as
      | { data?: { status?: string; details?: { error?: string } }[] }
      | null;
    const dead = (json?.data ?? [])
      .map((t, i) => (t?.details?.error === "DeviceNotRegistered" ? tokens[i] : null))
      .filter((t): t is string => Boolean(t));
    if (dead.length) await query("delete from device_tokens where token = any($1::text[])", [dead]);
  } catch (err) {
    console.error("Push failed", err instanceof Error ? err.message : err);
  }
}
