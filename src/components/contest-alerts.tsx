"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Bell, BellOff, CalendarPlus } from "lucide-react";

export type ContestItem = { site: "Codeforces" | "LeetCode" | "CodeChef"; name: string; start: number; durationMin: number; url: string };

const SITE_COLOR: Record<ContestItem["site"], string> = { Codeforces: "#1f8acb", LeetCode: "#d97706", CodeChef: "#7c4a2d" };
const KEY = "contest-alerts";
const LEADS = [60, 10]; // minutes before start

function fmtCountdown(ms: number) {
  if (ms <= 0) return "live now";
  const m = Math.floor(ms / 60000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  return d ? `in ${d}d ${h}h` : h ? `in ${h}h ${m % 60}m` : `in ${m}m`;
}

function icsFor(c: ContestItem) {
  const f = (t: number) => new Date(t).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const esc = (s: string) => s.replace(/[\\;,]/g, (m) => `\\${m}`).replace(/\n/g, "\\n");
  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//my-roadmaps//contests//EN",
    "BEGIN:VEVENT",
    `UID:${c.start}-${c.site}@my-roadmaps`,
    `DTSTAMP:${f(Date.now())}`,
    `DTSTART:${f(c.start)}`,
    `DTEND:${f(c.start + c.durationMin * 60000)}`,
    `SUMMARY:${esc(`${c.site}: ${c.name}`)}`,
    `URL:${c.url}`,
    `DESCRIPTION:${esc(c.url)}`,
    ...LEADS.flatMap((m) => ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(c.name)} starts in ${m} min`, `TRIGGER:-PT${m}M`, "END:VALARM"]),
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  return URL.createObjectURL(new Blob([body], { type: "text/calendar" }));
}

// Re-render every 30s for countdowns.
function useNow() {
  return useSyncExternalStore(
    (cb) => {
      const id = setInterval(cb, 30_000);
      return () => clearInterval(id);
    },
    () => Math.floor(Date.now() / 30_000) * 30_000,
    () => 0,
  );
}

export function ContestAlerts({ contests }: { contests: ContestItem[] }) {
  const now = useNow();
  const [enabled, setEnabled] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    // Restore the user's choice (only if the browser still allows notifications).
    const on = localStorage.getItem(KEY) === "on" && "Notification" in window && Notification.permission === "granted";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing from browser storage on mount
    setEnabled(on);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const timers: number[] = [];
    const fired: Set<string> = new Set(JSON.parse(sessionStorage.getItem("contest-fired") ?? "[]"));
    for (const c of contests) {
      for (const lead of LEADS) {
        const at = c.start - lead * 60000;
        const id = `${c.url}|${lead}`;
        const wait = at - Date.now();
        if (wait < -60000 || wait > 2 ** 31 - 1 || fired.has(id)) continue;
        timers.push(
          window.setTimeout(() => {
            fired.add(id);
            sessionStorage.setItem("contest-fired", JSON.stringify([...fired]));
            const n = new Notification(`${c.site} contest in ${lead} min`, { body: c.name, tag: id, requireInteraction: lead <= 10 });
            n.onclick = () => window.open(c.url, "_blank", "noopener");
          }, Math.max(0, wait)),
        );
      }
    }
    return () => timers.forEach(clearTimeout);
  }, [enabled, contests]);

  async function toggle() {
    if (enabled) {
      localStorage.setItem(KEY, "off");
      setEnabled(false);
      return;
    }
    if (!("Notification" in window)) return setMsg("This browser doesn't support notifications.");
    const p = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (p !== "granted") return setMsg("Notifications are blocked. Allow them for this site in the browser's address-bar settings.");
    localStorage.setItem(KEY, "on");
    setEnabled(true);
    setMsg("You'll get a notification 1 hour and 10 minutes before each contest while this site is open in a tab. Add contests to your calendar for reminders when it's closed.");
    new Notification("Contest alerts on", { body: contests[0] ? `Next: ${contests[0].name}` : "No contests scheduled yet." });
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <p className="label mb-0">Upcoming contests</p>
        <button onClick={toggle} className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-line-2 px-3 py-1 text-xs text-fog hover:text-paper" aria-pressed={enabled}>
          {enabled ? <Bell size={12} className="text-[#15803d]" /> : <BellOff size={12} />} {enabled ? "Alerts on" : "Notify me"}
        </button>
      </div>
      {msg && <p className="mt-2 rounded-lg bg-ink-3/60 p-2 text-xs text-fog">{msg}</p>}
      {contests.length ? (
        <ul className="mt-3 space-y-3 text-sm">
          {contests.map((c) => (
            <li key={c.url + c.start} className="flex items-start gap-2.5">
              <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: SITE_COLOR[c.site] }} aria-hidden />
              <div className="min-w-0 flex-1">
                <a href={c.url} target="_blank" rel="noopener noreferrer" className="font-medium leading-snug hover:underline">{c.name}</a>
                <p className="text-xs text-fog">
                  {c.site} · {new Date(c.start).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  {now > 0 && <> · <span className={c.start - now < 86400000 ? "font-medium text-paper" : ""}>{fmtCountdown(c.start - now)}</span></>}
                </p>
              </div>
              <a
                href="#"
                onClick={(e) => {
                  const a = e.currentTarget;
                  a.href = icsFor(c);
                  a.download = `${c.site}-${c.name}`.replace(/[^\w.-]+/g, "_").slice(0, 80) + ".ics";
                  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
                }}
                className="shrink-0 rounded-full p-1.5 text-fog hover:bg-ink-3 hover:text-paper"
                title="Add to calendar (.ics with 1h and 10m reminders)"
                aria-label={`Add ${c.name} to calendar`}
              >
                <CalendarPlus size={14} />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-fog">Couldn&apos;t reach the contest sites right now.</p>
      )}
    </div>
  );
}
