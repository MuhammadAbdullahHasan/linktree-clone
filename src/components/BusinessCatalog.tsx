"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { IconType } from "react-icons";
import {
  FaBuildingColumns,
  FaCircleCheck,
  FaCircleInfo,
  FaCrown,
  FaFileLines,
  FaGem,
  FaHandHoldingDollar,
  FaMedal,
  FaStar,
  FaTags,
  FaXmark,
} from "react-icons/fa6";

type Line = { kind: "row"; key: string; value: string } | { kind: "bullet"; text: string } | { kind: "text"; text: string };
type Item = { title: string; subtitle: string; lines: Line[] };

/**
 * The catalog text: an intro, then "## Title" blocks. In a block the first plain line is the
 * subtitle, "Key: value" is a detail row, "- item" a bullet, anything else a line of text.
 */
export function parseCatalog(text: string) {
  const intro: string[] = [];
  const items: Item[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("## ")) {
      items.push({ title: line.slice(3).trim(), subtitle: "", lines: [] });
      continue;
    }
    const item = items.at(-1);
    if (!item) {
      intro.push(line);
      continue;
    }
    if (/^[-•]\s+/.test(line)) {
      item.lines.push({ kind: "bullet", text: line.replace(/^[-•]\s+/, "") });
      continue;
    }
    // "Key: value" only when the key is short, so a sentence with a colon stays text.
    const i = line.indexOf(":");
    if (i > 0 && i <= 32 && line.slice(i + 1).trim() && !/https?$/i.test(line.slice(0, i))) {
      item.lines.push({ kind: "row", key: line.slice(0, i).trim(), value: line.slice(i + 1).trim() });
      continue;
    }
    if (!item.subtitle && item.lines.length === 0) item.subtitle = line;
    else item.lines.push({ kind: "text", text: line });
  }
  return { intro, items: items.filter((it) => it.title) };
}

/** Tile icons picked from words in the title. */
const ICONS: [RegExp, IconType][] = [
  [/platinum|premium|diamond/i, FaGem],
  [/gold/i, FaCrown],
  [/silver|basic|starter/i, FaMedal],
  [/withdraw|profit|payout|income/i, FaHandHoldingDollar],
  [/discount|offer|deal|benefit/i, FaTags],
  [/document|papers|require/i, FaFileLines],
  [/pay|bank|account/i, FaBuildingColumns],
  [/about|who we|company/i, FaCircleInfo],
  [/why|feature|highlight/i, FaStar],
];
const iconFor = (title: string) => ICONS.find(([re]) => re.test(title))?.[1] ?? FaCircleCheck;

/** Rows whose values are short sit side by side; long ones stack. */
const LONG_VALUE = 34;
const COLUMNS = 2;

function Details({ item, id, labelledBy, onClose }: { item: Item; id: string; labelledBy: string; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [item]);
  return (
    <div ref={ref} id={id} role="region" aria-labelledby={labelledBy} className="biz-plan-panel">
      <div className="flex items-start gap-3">
        <p className="biz-heading min-w-0 flex-1 text-[17px] leading-tight font-semibold">{item.title}</p>
        <button type="button" onClick={onClose} aria-label="Close" className="biz-plan-close">
          <FaXmark aria-hidden size={14} />
        </button>
      </div>
      <div className="biz-plan-body">
        {item.lines.map((line, j) => {
          if (line.kind === "bullet")
            return (
              <p key={j} className="biz-plan-bullet">
                {line.text}
              </p>
            );
          if (line.kind === "text")
            return (
              <p key={j} className="biz-plan-note">
                {line.text}
              </p>
            );
          const long = line.value.length > LONG_VALUE;
          return (
            <div key={j} className={long ? "biz-plan-row biz-plan-row-stack" : "biz-plan-row"}>
              <span className="text-[var(--biz-muted)]">{line.key}</span>
              <span className="font-semibold text-[var(--biz-text)]">{line.value}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Plans as a two-column grid of tiles. Tapping one opens its details right under its row and
 * closes whichever was open; tapping it again closes it.
 */
export default function BusinessCatalog({ label, text }: { label: string; text: string }) {
  const { intro, items } = parseCatalog(text);
  const [open, setOpen] = useState<number | null>(null);
  const uid = useId();
  if (!items.length && !intro.length) return null;

  // The details go after the last tile of the open tile's row. An odd last tile spans the row.
  const spansRow = (i: number) => items.length % COLUMNS === 1 && i === items.length - 1;
  const rowEnd = open === null ? -1 : spansRow(open) ? open : Math.min(items.length - 1, open - (open % COLUMNS) + COLUMNS - 1);

  return (
    <section className="mt-8" aria-labelledby={`${uid}-h`}>
      <h2 id={`${uid}-h`} className="biz-label biz-section">
        {label || "Plans"}
      </h2>
      {intro.map((p, i) => (
        <p key={i} className="mt-2 text-[15px] leading-snug text-[var(--biz-text)]">
          {p}
        </p>
      ))}
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {items.map((item, i) => {
          const Icon = iconFor(item.title);
          const isOpen = open === i;
          return (
            <div key={i} className="contents">
              <button
                type="button"
                id={`${uid}-t${i}`}
                aria-expanded={isOpen}
                aria-controls={isOpen ? `${uid}-p` : undefined}
                onClick={() => setOpen(isOpen ? null : i)}
                className={`biz-plan-tile${isOpen ? " is-open" : ""}${spansRow(i) ? " col-span-2" : ""}`}
              >
                <span aria-hidden className="biz-icon-tile">
                  <Icon size={15} />
                </span>
                <span className="biz-plan-tile-text mt-2.5 block min-w-0">
                  <span className="biz-heading block text-[15px] leading-tight font-semibold">{item.title}</span>
                  {item.subtitle && <span className="mt-1 block text-[12.5px] leading-snug text-[var(--biz-muted)]">{item.subtitle}</span>}
                </span>
              </button>
              {i === rowEnd && open !== null && (
                <div className="col-span-2">
                  <Details item={items[open]} id={`${uid}-p`} labelledBy={`${uid}-t${open}`} onClose={() => setOpen(null)} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
