"use client";
import type { ReactNode } from "react";
import { Pencil, type LucideIcon } from "lucide-react";
import { DEPT_NOUN, PROOF, areaDetail, money, percent } from "@/components/dashboard/area-text";
import { Chip, useEdits } from "@/components/dashboard/chip";
import { Swatch } from "@/components/dashboard/legend";
import { Flash } from "@/components/motion/motion";
import { Bar } from "@/components/motion/reveal";
import { SETTING_KIND, costToday, deptRateKey, hoursToday, type CalcResult, type OutputRow } from "@/lib/calculator";
import type { StaffTone, Tone } from "@/lib/tones";
import { cn, fmt } from "@/lib/utils";
import { AREA_ICON } from "./area-story";

/** Where the numbers come from, in the client's words and in the order the colour key lists them. */
const SOURCE: [Tone, string][] = [
  ["yours", "Changed by you"],
  ["prospect", "Your company data"],
  ["ae", "Entered by Techjays"],
  ["public", "Public fact (US government, BLS)"],
  ["techjays", "Techjays fact (published or internal)"],
  ["assumption", "Assumption, to confirm with you"],
];

/** The result's glow, as in the Calculation view: indigo into peach. */
const GLOW = "bg-[linear-gradient(100deg,rgb(104_114_255/0.05),rgb(104_114_255/0.14)_45%,rgb(227_160_60/0.14))]";

/** Points to the note on the most a team can free. Hangs outside the number, so amounts stay aligned. */
function Limited() {
  return <sup className="absolute -right-2 top-0.5 text-[10px] font-semibold">†</sup>;
}

const TH = "text-balance px-3 align-bottom leading-4 pb-3 pt-1 text-right text-xs font-medium text-deck-ink/60";
const TD = "px-3 py-3 text-right text-sm text-deck-ink/80";
/** Coloured tiles are one size and centred under their heading. */
const TILE = "px-1.5 py-2 text-center";
const CHIP = "w-[72px] shrink-0 whitespace-nowrap";

/** The heading of a column of tiles; a pencil when its numbers can be changed. */
function TileHead({ edit, children }: { edit?: boolean; children: ReactNode }) {
  return (
    <th scope="col" className={cn(TH, "px-1.5 text-center")}>
      <span className="inline-flex items-center gap-1">
        {children}
        {edit && <Pencil className="h-3 w-3 text-deck-blue" aria-hidden />}
      </span>
    </th>
  );
}

function AreaName({ icon: Icon, row }: { icon: LucideIcon; row: OutputRow }) {
  return (
    <span className="flex items-center gap-3.5">
      <Icon className="h-5 w-5 shrink-0 text-deck-blue" strokeWidth={1.7} aria-hidden />
      <span className="min-w-0">
        <span className="block text-sm font-semibold leading-5 text-deck-ink">{row.name}</span>
        <span className="block text-xs leading-4 text-deck-ink/60">{areaDetail(row)}</span>
      </span>
    </span>
  );
}

/** A figure that lights up for a moment when a change moves it. */
const Live = ({ children }: { children: string }) => (
  <Flash value={children} className="-mx-1 px-1">
    {children}
  </Flash>
);

/**
 * The Calculation view's figures for clients: read-only in the CXO summary, and with `editable` the prospect's own
 * calculator, where staff, time on task and cost per hour can be changed.
 * Today on the left, with AI on the right, one total, in the Calculation view's colours.
 */
export function CalculationTable({
  r,
  staffTone,
  changed = [],
  capShare,
  editable = false,
}: {
  r: CalcResult;
  staffTone: StaffTone;
  /** Settings the AE changed for this company: no longer our default estimate. */
  changed?: string[];
  /** The most of a team's time that can be counted as freed. */
  capShare: number;
  editable?: boolean;
}) {
  const e = useEdits();
  // On a prospect's own link, the numbers they changed in the Calculator tab.
  const yours = e.ed?.overridden;
  const setting = (key: OutputRow["share"] | OutputRow["cut"]): Tone =>
    yours?.has(key) ? "yours" : changed.includes(key) ? "ae" : SETTING_KIND[key];
  const typed = (key: string): Tone => (yours?.has(key) ? "yours" : "ae");
  const rate = (row: OutputRow): Tone =>
    yours?.has(deptRateKey(row.dept))
      ? "yours"
      : ({ set: "ae", people: "prospect", default: "public" } as const)[row.rateFrom];

  const rows = r.rows
    .filter((x) => x.basis !== "missing")
    .sort((a, b) => b.counted - a.counted)
    .map((row) => {
      const call = row.basis === "discovery";
      return {
        row,
        staff: call ? `${fmt.int(row.estimates)} quotes` : fmt.int(row.staff),
        staffTone: call ? typed("estimates_per_year") : yours?.has(row.dept) ? "yours" : (staffTone[row.dept] ?? "ae"),
        time: call ? `${fmt.int(row.minutes)} min` : percent(row.timeShare),
        staffEdit: !editable
          ? undefined
          : call
            ? e.input("estimates_per_year", row.estimates)
            : e.input(row.dept, row.staff || null),
        timeEdit: !editable
          ? undefined
          : call
            ? e.input("minutes_per_estimate", row.minutes)
            : e.setting(row.share, row.timeShare, "pct"),
        rateEdit: editable ? e.rate(row.dept, row.rate) : undefined,
        timeTone: call ? typed("minutes_per_estimate") : setting(row.share),
        rateTone: rate(row),
        cutTone: setting(row.cut),
        now: hoursToday(row, r),
        cost: costToday(row, r),
        // As counted, so hours × rate is always the amount next to it.
        saved: row.hoursSaved * row.capFactor,
        // Marked whenever the limit changes a figure shown in the row.
        capped: fmt.int(row.hoursSaved * row.capFactor) !== fmt.int(row.hoursSaved),
      };
    });
  const sum = (f: (x: (typeof rows)[number]) => number) => rows.reduce((a, x) => a + f(x), 0);
  const now = sum((x) => x.now);
  const saved = sum((x) => x.saved);
  const cost = money(sum((x) => x.cost));
  const share = now > 0 ? `${Math.round((saved / now) * 100)}%` : "–";
  const max = Math.max(1, ...rows.map((x) => x.row.counted));
  const sources = SOURCE.filter(
    ([tone]) =>
      (editable && tone === "yours") ||
      rows.some((x) => [x.staffTone, x.timeTone, x.rateTone, x.cutTone].includes(tone)),
  );
  const proof = rows.filter((x) => PROOF[x.row.id]);
  const left = r.rows.filter((x) => x.basis === "missing");

  type Shown = (typeof rows)[number];
  const staffTile = (x: Shown) => (
    <Chip v={x.staff} label={DEPT_NOUN[x.row.dept]} tone={x.staffTone} edit={x.staffEdit} className={CHIP} compact />
  );
  const timeTile = (x: Shown) => (
    <Chip v={x.time} label="time on task" tone={x.timeTone} edit={x.timeEdit} className={CHIP} compact />
  );
  const rateTile = (x: Shown) => (
    <Chip
      v={`$${x.row.rate.toFixed(2)}`}
      label={`cost per hour for ${DEPT_NOUN[x.row.dept]}`}
      tone={x.rateTone}
      edit={x.rateEdit}
      className={CHIP}
      compact
    />
  );
  /** An area without staff: in the calculator it can be filled in. */
  const emptyTile = (row: OutputRow) => (
    <Chip
      v="–"
      label={DEPT_NOUN[row.dept]}
      tone={yours?.has(row.dept) ? "yours" : "missing"}
      edit={e.input(row.dept, null)}
      className={CHIP}
      compact
    />
  );
  // Room for the pencils.
  const tileCol = editable ? "w-[108px]" : "w-[90px]";
  const key = (
    <p
      data-tour={editable ? "colours" : undefined}
      className={cn(
        "flex-wrap gap-x-5 gap-y-1 text-xs text-deck-ink/60",
        editable ? "mb-4 flex" : "hidden pb-1 xl:flex print:flex",
      )}
    >
      {sources.map(([tone, label]) => (
        <span key={tone} className="inline-flex items-center gap-1.5">
          <Swatch tone={tone} /> {label}
        </span>
      ))}
    </p>
  );

  return (
    <div className="mt-5">
      {editable && key}
      <div className="overflow-hidden rounded-[22px] border border-deck-line bg-white shadow-[0_10px_40px_rgb(60_70_160/0.06)]">
        {/* Phones, tablets and small windows: one line per area. */}
        <ul className="divide-y divide-deck-line xl:hidden print:hidden">
          {rows.map((x, i) => (
            <li key={x.row.id} data-tour={i === 0 ? "row" : undefined} className="px-4 py-3 even:bg-tile/45">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-snug text-deck-ink">{x.row.name}</p>
                  <p className="mt-1 text-xs text-deck-ink/60 tnum">
                    {editable ? (
                      <>{fmt.int(x.saved)} hours saved a year</>
                    ) : (
                      <>
                        <span className="block sm:inline">
                          {fmt.int(x.now)} hours today<span className="hidden sm:inline">, </span>
                        </span>
                        <span className="block sm:inline">{fmt.int(x.saved)} saved</span>
                      </>
                    )}
                  </p>
                </div>
                <div className={cn("min-w-[84px] shrink-0 rounded-xl px-3 py-1.5 text-right tnum", GLOW)}>
                  <p className="relative text-base font-bold leading-snug text-deck-ink">
                    <Live>{money(x.row.counted)}</Live>
                    {x.capped && <Limited />}
                  </p>
                  <p className="mt-0.5 text-xs text-deck-ink/60">of {money(x.cost)}</p>
                </div>
              </div>
              {editable && (
                <div
                  data-tour={i === 0 ? "edit" : undefined}
                  className="mt-3 flex max-w-sm justify-between gap-2 text-center text-[11px] text-deck-ink/60"
                >
                  {(
                    [
                      ["Staff in team", staffTile(x)],
                      ["Time on task", timeTile(x)],
                      [
                        "Hours a year",
                        <span
                          key="hours"
                          className="flex h-8 items-center justify-center text-sm text-deck-ink/80 tnum"
                        >
                          <Live>{fmt.int(x.now)}</Live>
                        </span>,
                      ],
                      ["Cost per hour", rateTile(x)],
                    ] as const
                  ).map(([label, tile]) => (
                    <div key={label}>
                      <p className="mb-1">{label}</p>
                      {tile}
                    </div>
                  ))}
                </div>
              )}
            </li>
          ))}
          {editable &&
            left.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-4 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold leading-snug text-deck-ink">{row.name}</p>
                  <p className="mt-1 text-xs text-deck-ink/60">
                    Not counted yet: how many {DEPT_NOUN[row.dept]} do you have?
                  </p>
                </div>
                {emptyTile(row)}
              </li>
            ))}
          <li
            data-tour="total"
            className="flex items-center justify-between gap-4 border-t-2 border-deck-ink/80 bg-deck-sky/50 px-4 py-4 text-deck-ink"
          >
            <div>
              <p className="text-sm font-semibold">Total a year</p>
              <p className="mt-0.5 text-xs text-deck-ink/60 tnum">
                <span className="block sm:inline">
                  {fmt.int(now)} hours today<span className="hidden sm:inline">, </span>
                </span>
                <span className="block sm:inline">{fmt.int(saved)} saved</span>
              </p>
            </div>
            <div className="pr-3 text-right tnum">
              <p className="font-heading text-xl font-bold text-deck-blue">{money(r.costSavings)}</p>
              <p className="text-xs text-deck-ink/60">of {cost}</p>
            </div>
          </li>
        </ul>

        <div className="hidden overflow-x-auto xl:block print:block">
          <table className="w-full table-fixed border-collapse tnum">
            <colgroup>
              <col />
              <col className={tileCol} />
              <col className={tileCol} />
              <col className="w-[98px]" />
              <col className={tileCol} />
              <col className="w-[100px]" />
              <col className="w-[84px]" />
              <col className="w-[94px]" />
              <col className="w-[138px]" />
            </colgroup>
            <thead>
              <tr className="text-xs font-bold">
                <td />
                <th scope="colgroup" colSpan={5} className="px-3 pb-2 pt-4 text-deck-ink">
                  <span className="block border-b border-deck-line pb-1.5 text-center">Today</span>
                </th>
                <th scope="colgroup" colSpan={3} className="pb-2 pl-3 pr-5 pt-4 text-deck-blue">
                  <span className="block border-b border-deck-bright/40 pb-1.5 text-center">With AI</span>
                </th>
              </tr>
              <tr className="border-b border-deck-line">
                <th scope="col" className={cn(TH, "pl-6 text-left")}>
                  Area of work
                </th>
                <TileHead edit={editable}>Staff in team</TileHead>
                <TileHead edit={editable}>Time on task</TileHead>
                <th scope="col" className={TH}>
                  Hours a year
                </th>
                <TileHead edit={editable}>Cost per hour</TileHead>
                <th scope="col" className={TH}>
                  Cost this represents
                </th>
                <TileHead>Time cut</TileHead>
                <th scope="col" className={TH}>
                  Hours saved
                </th>
                <th scope="col" className={cn(TH, "pr-5")}>
                  Saved a year
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x, i) => {
                const Icon = AREA_ICON[x.row.id];
                return (
                  <tr
                    key={x.row.id}
                    data-tour={i === 0 ? "row" : undefined}
                    className="avoid-break border-b border-deck-line even:bg-tile/45"
                  >
                    <th scope="row" className="py-3 pl-6 pr-3 text-left font-normal">
                      <AreaName icon={Icon} row={x.row} />
                    </th>
                    <td data-tour={i === 0 ? "edit" : undefined} className={TILE}>
                      {staffTile(x)}
                    </td>
                    <td className={TILE}>{timeTile(x)}</td>
                    <td className={TD}>
                      <Live>{fmt.int(x.now)}</Live>
                    </td>
                    <td className={TILE}>{rateTile(x)}</td>
                    <td className={cn(TD, "font-semibold text-deck-ink")}>
                      <Live>{money(x.cost)}</Live>
                    </td>
                    <td className={TILE}>
                      <Chip
                        v={percent(x.row.timeCut)}
                        label="time cut by AI"
                        tone={x.cutTone}
                        className={CHIP}
                        compact
                      />
                    </td>
                    <td className={TD}>
                      <Live>{fmt.int(x.saved)}</Live>
                    </td>
                    <td className="py-2 pl-3 pr-5">
                      <span className={cn("block rounded-xl px-3 pb-2 pt-1.5 text-right", GLOW)}>
                        <span className="relative font-heading text-base font-bold leading-6 text-deck-ink">
                          <Live>{money(x.row.counted)}</Live>
                          {x.capped && <Limited />}
                        </span>
                        <Bar
                          value={x.row.counted / max}
                          className="bg-deck-navy"
                          trackClassName="mt-1 h-1 w-full bg-white/80"
                        />
                      </span>
                    </td>
                  </tr>
                );
              })}
              {editable &&
                left.map((row) => {
                  const Icon = AREA_ICON[row.id];
                  return (
                    <tr key={row.id} className="border-b border-deck-line even:bg-tile/45">
                      <th scope="row" className="py-3 pl-6 pr-3 text-left font-normal">
                        <AreaName icon={Icon} row={row} />
                      </th>
                      <td className={TILE}>{emptyTile(row)}</td>
                      <td colSpan={7} className="px-3 py-3 text-left text-sm text-deck-ink/60">
                        Not counted yet: enter how many {DEPT_NOUN[row.dept]} you have to include this area.
                      </td>
                    </tr>
                  );
                })}
              <tr data-tour="total" className="avoid-break border-t-2 border-deck-ink/80 bg-deck-sky/50 text-deck-ink">
                <th scope="row" colSpan={3} className="py-4 pl-6 pr-3 text-left text-sm font-semibold">
                  Total a year
                </th>
                <td className="px-3 py-4 text-right text-sm font-semibold">{fmt.int(now)}</td>
                <td />
                <td className="px-3 py-4 text-right text-sm font-semibold">{cost}</td>
                <td className="px-1.5 py-4 text-center text-sm font-semibold">{share}</td>
                <td className="px-3 py-4 text-right text-sm font-semibold">{fmt.int(saved)}</td>
                <td className="py-4 pl-3 pr-8 text-right font-heading text-xl font-bold leading-6 text-deck-blue">
                  <Live>{money(r.costSavings)}</Live>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-4 space-y-1.5 text-xs leading-relaxed text-deck-ink/60">
        {!editable && key}
        <p>
          Hours a year = staff × {fmt.int(r.hoursYear)} work hours × time on task. Hours saved = hours a year × time cut
          {r.safety < 1 && ` × ${percent(r.safety)}, kept low as a safety margin`}. Cost this represents = hours a year
          × cost per hour.
        </p>
        <p>
          {rows.some((x) => x.capped) && "† Limited: "}No team is counted as freeing more than {percent(capShare)} of
          its time.
        </p>
        {proof.length > 0 && (
          <p>Already delivered: {proof.map((x) => `${x.row.name} (${PROOF[x.row.id]})`).join("; ")}.</p>
        )}
        {!editable && left.length > 0 && (
          <p>Not counted, no staff found: {left.map((x) => `${x.name} (${DEPT_NOUN[x.dept]})`).join(", ")}.</p>
        )}
      </div>
    </div>
  );
}
