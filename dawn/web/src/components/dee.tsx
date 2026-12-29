import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Dee, dawn's mascot: a rooster shaped like the D of the logo. Each pose has one meaning, so use the one that fits.
 * - hello: welcome
 * - goodbye: the same wave, looking up. For the end of a page
 * - reading: looks down at something below, while dawn works on it
 * - found: the resume proves it
 * - missing: a gap, said honestly
 * - edit: rewording a line
 * - crow: good news
 * - sleep: nothing here yet
 */
export type DeePose = "hello" | "goodbye" | "reading" | "found" | "missing" | "edit" | "crow" | "sleep";

const NAVY = "#0b1220";
const CORAL = "#ff7f5c";
const YOLK = "#ffb22e";
const WING = "#0c95ab";
const GREY = "#94a3b8";
const BODY = "M150 104H236C332 104 388 168 388 248C388 332 328 388 236 388H164C136 388 120 370 120 344V134C120 114 132 104 150 104Z";
const LINE = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Where the left pupil is. The right one is 76 to its right. */
const PUPILS: Partial<Record<DeePose, [number, number]>> = {
  hello: [256, 194], goodbye: [256, 186], reading: [248, 209], found: [260, 202], missing: [260, 202], edit: [261, 203]
};
const CLOSED_EYES: Partial<Record<DeePose, string>> = {
  crow: "M222 196C232 172 260 172 270 196M304 196C312 174 340 174 348 196",
  sleep: "M222 190C232 208 260 208 270 190M304 190C312 206 340 206 348 190"
};

function Eyes({ pose }: { pose: DeePose }) {
  const pupil = PUPILS[pose];
  if (!pupil) return <path d={CLOSED_EYES[pose]} stroke={NAVY} strokeWidth="9" {...LINE} />;
  const [x, y] = pupil;
  return (
    <>
      <ellipse cx="246" cy="190" rx="31" ry="36" fill="#fff" />
      <ellipse cx="326" cy="190" rx="28" ry="34" fill="#fff" />
      <circle cx={x} cy={y} r="17" fill={NAVY} />
      <circle cx={x + 76} cy={y} r="16" fill={NAVY} />
      <circle cx={x + 6} cy={y - 7} r="6" fill="#fff" />
      <circle cx={x + 82} cy={y - 7} r="5.5" fill="#fff" />
      {pose === "missing" && <path d="M218 140C230 128 252 126 264 136M304 150H344" stroke={NAVY} strokeWidth="8" {...LINE} />}
    </>
  );
}

function Beak({ pose }: { pose: DeePose }) {
  if (pose === "crow") {
    return (
      <>
        <ellipse cx="294" cy="292" rx="11" ry="14" fill={CORAL} />
        <path d="M266 244C270 292 318 292 322 244Z" fill="#8a2f1c" />
        <ellipse cx="294" cy="268" rx="14" ry="8" fill={CORAL} />
        <path d="M260 240C266 208 322 208 328 240C312 250 276 250 260 240Z" fill={YOLK} />
      </>
    );
  }
  const flat = pose === "missing" || pose === "sleep";
  return (
    <>
      <ellipse cx="294" cy="270" rx="11" ry="16" fill={CORAL} />
      <path d="M264 230C272 216 314 216 322 230C326 240 304 264 294 264C284 264 260 240 264 230Z" fill={YOLK} />
      <path d={flat ? "M272 240C286 236 302 236 314 240" : "M268 236C284 244 304 244 318 236"} stroke="#c97a08" strokeWidth="4" {...LINE} />
    </>
  );
}

/** What is written on the resume Dee holds. */
const PAGE: Partial<Record<DeePose, ReactNode>> = {
  found: (
    <>
      <rect x="14" y="48" width="96" height="22" rx="5" fill="#5eead4" />
      <path d="M22 59H100" stroke={NAVY} strokeWidth="6" {...LINE} />
      <path d="M20 90H102M20 110H102M20 130H70" stroke={GREY} strokeWidth="6" {...LINE} />
    </>
  ),
  missing: (
    <>
      <path d="M20 54H102M20 118H102M20 134H70" stroke={GREY} strokeWidth="6" {...LINE} />
      <rect x="16" y="72" width="92" height="26" rx="5" fill="#fff1e6" stroke="#b45309" strokeWidth="4" strokeDasharray="9 7" />
    </>
  ),
  edit: (
    <>
      <path d="M20 54H102M20 78H54M20 102H102M20 124H70" stroke={GREY} strokeWidth="6" {...LINE} />
      <path d="M62 78H88" stroke="#14b8a6" strokeWidth="9" {...LINE} />
    </>
  )
};

/**
 * The feet are on the picture's bottom edge, so Dee stands on whatever is directly below. Set the width with `className`.
 * Without a `label` the picture is decoration, and screen readers skip it.
 */
export function Dee({ pose, label, className }: { pose: DeePose; label?: string; className?: string }) {
  const id = useId();
  const asleep = pose === "sleep";
  const page = PAGE[pose];
  return (
    <svg viewBox="20 16 450 421" data-pose={pose} className={cn("block h-auto max-w-full shrink-0", className)} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      <defs>
        <linearGradient id={`${id}-body`} x1="0" y1="0" x2="0.7" y2="1"><stop offset="0" stopColor="#1df2cf" /><stop offset="1" stopColor="#0bb5dc" /></linearGradient>
        <clipPath id={`${id}-clip`}><path d={BODY} /></clipPath>
      </defs>
      <g transform={asleep ? "translate(0 34)" : undefined}>
        <g strokeWidth="25" {...LINE}><path d="M150 200L54 152" stroke="#5eead4" /><path d="M150 238L38 204" stroke="#2dd4bf" /><path d="M150 276L52 258" stroke="#12b5c9" /></g>
        <g fill={CORAL}><ellipse cx="228" cy="74" rx="21" ry="42" /><ellipse cx="228" cy="78" rx="19" ry="36" transform="rotate(-42 228 122)" /><ellipse cx="228" cy="78" rx="19" ry="36" transform="rotate(42 228 122)" /></g>
        <path d={asleep ? "M184 396L206 386L228 396M264 396L286 386L308 396" : "M206 380V422M184 430L206 420L228 430M286 372V422M264 430L286 420L308 430"} stroke={YOLK} strokeWidth="13" {...LINE} />
        {(pose === "hello" || pose === "goodbye" || pose === "crow") && <path d="M366 268C404 270 444 236 450 188C452 168 430 164 420 180C408 200 384 206 362 214Z" fill={WING} />}
        {pose === "edit" && <path d="M372 226C404 220 452 226 466 250C472 268 452 280 438 270C420 262 398 266 378 270Z" fill={WING} />}
        <path d={BODY} fill={`url(#${id}-body)`} />
        <ellipse cx="292" cy="350" rx="92" ry="72" fill="#d3fcf3" clipPath={`url(#${id}-clip)`} />
        <Eyes pose={pose} />
        <ellipse cx="212" cy="236" rx="15" ry="9" fill="#8ff7e4" />
        <ellipse cx="362" cy="234" rx="12" ry="9" fill="#7fe6f3" />
        <Beak pose={pose} />
        <path d="M142 262C190 244 232 268 222 312C214 344 172 344 154 318C142 300 136 280 142 262Z" fill={WING} />
      </g>
      {page && (
        <>
          <g transform="translate(322 252) rotate(8)">
            <rect width="124" height="152" rx="10" fill="#fff" stroke={NAVY} strokeWidth="5" />
            <path d="M20 28H74" stroke={NAVY} strokeWidth="8" {...LINE} />
            {page}
          </g>
          {pose === "edit" ? (
            <g transform="translate(394 338) rotate(32)" stroke={NAVY} strokeWidth="5" strokeLinejoin="round"><path d="M-10 -96H10V-14L0 6L-10 -14Z" fill={YOLK} /><path d="M-10 -96H10V-80H-10Z" fill={CORAL} /></g>
          ) : <path d="M300 330C318 306 350 312 352 334C352 356 318 362 302 352C294 346 294 338 300 330Z" fill={WING} />}
        </>
      )}
      {pose === "crow" && <path d="M400 122L424 96M366 78L378 46" stroke={CORAL} strokeWidth="11" {...LINE} />}
      {asleep && <g className="stroke-cyan-700 dark:stroke-teal-300" {...LINE}><path d="M396 92H424L396 124H424" strokeWidth="9" /><path d="M440 40H462L440 66H462" strokeWidth="7" /></g>}
    </svg>
  );
}
