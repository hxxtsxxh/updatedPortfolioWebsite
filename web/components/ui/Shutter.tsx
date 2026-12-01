"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getStatus, live, onStatus, setCalm as applyCalm, setPaused, writeStore } from "@/lib/engine/live";
import { getScene, onScene } from "@/lib/engine/stage";
import { CAMERA_DEFAULT, CAMERA_STOPS, setCameraStop, type CameraKey } from "@/lib/engine/camera";
import { askForTilt } from "@/lib/engine/tilt";
import { onSound, restoreSound, setSound, soundOn } from "@/lib/audio/soundscape";
import { on } from "@/lib/ui-events";
import { SKY_CHOICES, chooseSky, describe, getWeather, onWeather, type WeatherState } from "@/lib/engine/weather";

const SLIDERS: { key: CameraKey; name: string }[] = [
  { key: "shutter", name: "Shutter speed" },
  { key: "aperture", name: "Aperture" },
  { key: "iso", name: "ISO" },
  { key: "nd", name: "ND filter" },
];

/**
 * The camera's settings, sound, pause, calm motion and the weather, on every page with a scene.
 * There is no button on screen: the panel opens with the C key or "Camera settings" in the
 * Jump to menu, and closes with Escape or a click elsewhere.
 */
export default function Shutter() {
  const status = useSyncExternalStore(onStatus, getStatus, () => "idle" as const);
  const hasScene = useSyncExternalStore(onScene, () => getScene() !== null, () => false);
  const [calm, setCalm] = useState<boolean | null>(null);
  const [paused, setPausedState] = useState(false);
  const [sound, setSoundState] = useState(false);
  const [wx, setWx] = useState<WeatherState | null>(null);
  const [open, setOpen] = useState(false);
  const [cam, setCam] = useState({ ...CAMERA_DEFAULT });
  const opener = useRef<HTMLElement | null>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // The engine loads after this control; follow every change, whoever makes it.
    const syncCalm = () => setCalm(live.calm);
    const id = window.setTimeout(() => {
      syncCalm();
      setWx(getWeather());
    }, 50);
    window.addEventListener("calm", syncCalm);
    const syncPause = (e: Event) => setPausedState((e as CustomEvent<boolean>).detail);
    window.addEventListener("paused", syncPause);
    const offWx = onWeather(setWx);
    restoreSound();
    const offSound = onSound(setSoundState);
    const offCam = on("open-camera", () =>
      setOpen((o) => {
        if (!o) opener.current = document.activeElement as HTMLElement | null;
        return !o;
      }),
    );
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("calm", syncCalm);
      window.removeEventListener("paused", syncPause);
      offWx();
      offSound();
      offCam();
    };
  }, []);

  // Escape closes the panel and focus goes back to where it was; so does a click outside it.
  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLInputElement>("input")?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        opener.current?.focus?.();
      }
    };
    const away = (e: PointerEvent) => {
      if (!panel.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", away);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", away);
    };
  }, [open]);

  if (status === "failed" || status === "idle" || !hasScene) return null;
  const toggleCalm = () => {
    const next = !live.calm;
    writeStore("exposure-calm", next ? "1" : "0");
    applyCalm(next);
  };
  const toggleSound = () => {
    void askForTilt();
    setSound(!soundOn());
  };
  const setStop = (key: CameraKey, v: number) => setCam(setCameraStop(live.camera, key, v));
  const reset = () => {
    let next = { ...live.camera };
    for (const k of Object.keys(CAMERA_DEFAULT) as CameraKey[]) next = setCameraStop(live.camera, k, CAMERA_DEFAULT[k]);
    setCam(next);
  };
  const changed = SLIDERS.some((s) => cam[s.key] !== CAMERA_DEFAULT[s.key]);

  return (
    <div className="shutter" data-panel hidden={!open}>
      <div className="shutter__camera">
        <div id="camera-panel" ref={panel} className="camera-panel" role="group" aria-label="Camera settings" hidden={!open}>
          {SLIDERS.map(({ key, name }) => {
            const stops = CAMERA_STOPS[key];
            const id = `cam-${key}`;
            return (
              <div className="camera-panel__row" key={key}>
                <label htmlFor={id}>{name}</label>
                <output htmlFor={id}>{stops[cam[key]]!.label}</output>
                <input
                  id={id}
                  type="range"
                  min={0}
                  max={stops.length - 1}
                  step={1}
                  value={cam[key]}
                  aria-valuetext={stops[cam[key]]!.label}
                  onChange={(e) => setStop(key, Number(e.currentTarget.value))}
                />
              </div>
            );
          })}
          <p className="camera-panel__note">
            Longer shutter speeds stretch every streak; a wide aperture throws more of the light out of focus; ISO brightens and adds
            grain; an ND filter darkens the scene.
          </p>
          <div className="camera-panel__toggles" role="group" aria-label="Scene">
            <button type="button" aria-pressed={paused} onClick={() => setPaused(!live.paused)}>
              Pause
            </button>
            <button type="button" aria-pressed={sound} onClick={toggleSound}>
              Sound
            </button>
            {calm !== null && (
              <button type="button" aria-pressed={calm} onClick={toggleCalm}>
                Calm motion
              </button>
            )}
          </div>
          {wx && (
            <div className="camera-panel__sky">
              <div className="camera-panel__toggles" role="group" aria-label="Weather">
                {SKY_CHOICES.map((c) => (
                  <button key={c.id} type="button" aria-pressed={wx.choice === c.id} onClick={() => chooseSky(c.id)}>
                    {c.label}
                  </button>
                ))}
              </div>
              <p className="camera-panel__note" aria-live="polite">
                {describe(wx)}
              </p>
              <p className="camera-panel__note camera-panel__fine">
                Live uses your rough location from your IP address (get.geojs.io) to fetch the weather there (Open-Meteo). It&rsquo;s
                kept only in this browser, for half an hour.
              </p>
            </div>
          )}
          <div className="camera-panel__foot">
            <button type="button" onClick={reset} disabled={!changed}>
              Reset camera
            </button>
            <span className="camera-panel__keys">
              Shortcuts: <kbd>?</kbd>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
