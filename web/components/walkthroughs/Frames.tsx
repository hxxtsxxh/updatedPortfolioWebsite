"use client";

import { useRef, type ReactNode } from "react";
import GlareHover from "@/components/bits/GlareHover";

/** Tilts its child a little toward the pointer, like a device held in the hand. */
function useTilt() {
  const ref = useRef<HTMLDivElement>(null);
  const onMove = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse" || document.documentElement.dataset.calm === "1") return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--rx", `${(-y * 5).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${(x * 7).toFixed(2)}deg`);
  };
  const onLeave = () => {
    ref.current?.style.setProperty("--rx", "0deg");
    ref.current?.style.setProperty("--ry", "0deg");
  };
  return { ref, onMove, onLeave };
}

/** An iPhone-shaped frame (Dynamic Island, status bar, home indicator) around a live app screen. */
export function PhoneFrame({ children, label }: { children: ReactNode; label: string }) {
  const { ref, onMove, onLeave } = useTilt();
  return (
    <div className="phone-stage" onPointerMove={onMove} onPointerLeave={onLeave}>
      <div className="phone" ref={ref} role="group" aria-label={label}>
        <GlareHover className="device-glare" background="transparent" borderColor="transparent" borderRadius="inherit" glareColor="#ffffff" glareOpacity={0.22} glareAngle={-35} glareSize={260} width="100%" height="100%">
        <div className="phone__screen">
          <div className="phone__status" aria-hidden="true">
            <span>9:41</span>
            <span className="phone__island" />
            <span className="phone__icons">
              <i className="i-signal" />
              <i className="i-wifi" />
              <i className="i-battery" />
            </span>
          </div>
          <div className="phone__app">{children}</div>
          <span className="phone__home" aria-hidden="true" />
        </div>
        </GlareHover>
      </div>
    </div>
  );
}

/** A browser window around a web app (the address shown is a label, never a live link). */
export function BrowserFrame({ children, address, label }: { children: ReactNode; address: string; label: string }) {
  const { ref, onMove, onLeave } = useTilt();
  return (
    <div className="browser-stage" onPointerMove={onMove} onPointerLeave={onLeave}>
      <div className="browser" ref={ref} role="group" aria-label={label}>
        <div className="browser__bar" aria-hidden="true">
          <span className="browser__dots">
            <i />
            <i />
            <i />
          </span>
          <span className="browser__address">{address}</span>
        </div>
        <GlareHover className="device-glare device-glare--page" background="transparent" borderColor="transparent" borderRadius="0" glareColor="#ffffff" glareOpacity={0.1} glareAngle={-35} glareSize={220} width="100%" height="auto">
          <div className="browser__page">{children}</div>
        </GlareHover>
      </div>
    </div>
  );
}

/**
 * A walkthrough: the device on one side; on the other, the steps (which you can jump
 * between) and what is happening under the hood at this step.
 */
export function Walkthrough({
  title,
  intro,
  steps,
  step,
  onStep,
  device,
  explain,
  note,
  onRestart,
}: {
  title: string;
  intro: string;
  steps: string[];
  step: number;
  onStep?: (i: number) => void;
  device: ReactNode;
  explain: ReactNode;
  note: string;
  onRestart: () => void;
}) {
  return (
    <section className="walk" id="try" aria-labelledby="walk-title">
      <div className="walk__head">
        <h2 id="walk-title">{title}</h2>
        <p>{intro}</p>
      </div>
      <div className="walk__body">
        <div className="walk__device">{device}</div>
        <div className="walk__side">
          <ol className="walk__steps">
            {steps.map((s, i) => (
              <li key={s} className={i === step ? "is-now" : i < step ? "is-done" : undefined}>
                {onStep && i <= step ? (
                  <button type="button" onClick={() => onStep(i)} aria-current={i === step ? "step" : undefined}>
                    {s}
                  </button>
                ) : (
                  <span aria-current={i === step ? "step" : undefined}>{s}</span>
                )}
              </li>
            ))}
          </ol>
          <div className="walk__explain" aria-live="polite">
            <p className="walk__label">What&rsquo;s happening</p>
            {explain}
          </div>
          <div className="walk__foot">
            <button type="button" onClick={onRestart}>
              Start over
            </button>
            <p className="walk__note">{note}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
