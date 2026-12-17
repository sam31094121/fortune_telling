'use client';

import { useEffect, useRef, useState } from 'react';

// A short low-pass noise burst with a dry initial contact. No recorded sample.
function createImpact(ctx: AudioContext) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .205), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let low = 0, body = 0, top = 0, peak = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / ctx.sampleRate;
    const noise = Math.random() * 2 - 1;
    const cutoff = 1 - Math.exp(-2 * Math.PI * (125 + 175 * Math.exp(-t * 50)) / ctx.sampleRate);
    low += cutoff * (noise - low);
    body += cutoff * (low - body);
    top += (1 - Math.exp(-2 * Math.PI * 1500 / ctx.sampleRate)) * (noise - top);
    const envelope = Math.min(1, t * 800) * Math.max(0, 1 - t / .205);
    data[i] = envelope * (body * Math.exp(-t * 14) + .12 * top * Math.exp(-t * 140));
    peak = Math.max(peak, Math.abs(data[i]));
  }
  for (let i = 0; i < data.length; i++) data[i] *= .58 / Math.max(.001, peak);
  return buffer;
}

export function useLandingSound() {
  const audio = useRef<{ ctx: AudioContext; impact: AudioBuffer } | null>(null);
  const current = useRef<AudioBufferSourceNode | null>(null);
  const [muted, setMuted] = useState(false);
  const [ready, setReady] = useState(false);
  const stop = () => {
    current.current?.stop();
    current.current?.disconnect();
    current.current = null;
  };
  const unlock = () => {
    if (!window.AudioContext) return;
    try {
      if (!audio.current) {
        const ctx = new AudioContext({ latencyHint: 'interactive' });
        audio.current = { ctx, impact: createImpact(ctx) };
        ctx.onstatechange = () => setReady(ctx.state === 'running');
      }
      const { ctx } = audio.current;
      if (ctx.state === 'running') setReady(true);
      else void ctx.resume().catch(() => setReady(false));
    } catch { setReady(false); }
  };
  const hit = () => {
    const engine = audio.current;
    if (muted || !engine || engine.ctx.state !== 'running' || document.hidden) return;
    stop();
    const source = engine.ctx.createBufferSource();
    source.buffer = engine.impact;
    source.connect(engine.ctx.destination);
    current.current = source;
    source.onended = () => {
      source.disconnect();
      if (current.current === source) current.current = null;
    };
    source.start();
  };
  useEffect(() => () => {
    stop();
    if (!audio.current) return;
    audio.current.ctx.onstatechange = null;
    void audio.current.ctx.close();
    audio.current = null;
  }, []);
  return { muted, ready, hit, stop, unlock, toggle: () => {
    if (!muted && ready) { stop(); setMuted(true); }
    else { setMuted(false); unlock(); }
  } };
}
