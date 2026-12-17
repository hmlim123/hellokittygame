import { RHYTHMS, sameExtraVisit, TUNE_BEAT_MS, TUNE_DURATION, TUNE_INSTRUMENTS } from "../../shared/village-visit-extras.mjs";
import { visitTime } from "./visit-clock";
import { useVillageProjects, type VisitExtras } from "./village-projects";
import { OUTING_SPOTS } from "../../shared/picnic-outing.mjs";
import { homeFloorHeight } from "./home-world";
import { onVillagePath } from "../../shared/village-world.mjs";
import { useVisitsStore } from "./visits";
import { useEffect, useMemo, useRef, useState } from "react";
import { RoomSound } from "../../dist/sound.js";
import type { Story } from "./types";
import { useHomeMotion } from "./home-motion";
import { useVillageMotion } from "./village-motion";
import { useVoiceCall } from "./voice-call";

export const AUDIO_CHANNELS = [
  { id: "music", label: "Background music" },
  { id: "effects", label: "Sound effects" },
  { id: "voice", label: "Spoken dialogue" },
] as const;
type Channel = typeof AUDIO_CHANNELS[number]["id"];
export type AudioOptions = Record<Channel, boolean>;
type Area = "room" | "village" | "adventure";
type Surface = "wood" | "rug" | "stone" | "grass";
type Cue = "door" | "shutter" | "stir" | "oven" | "cheers" | "bell" | "tumbler" | "keepsake" | "spill" | "plate" | "pour" | "crunch" | "sip" | "icing" | "hide-start" | "seek-start" | "chase-start" | "tray-settle" | "water-soil" | "basket" | "lantern" | "crumble";

const projectSounds: Record<string, Cue> = {
  "festival-decor": "lantern", "festival-pack": "tray-settle", "festival-serve": "plate",
  "harvest-water": "water-soil", "harvest-pick": "basket", "harvest-serve": "plate",
  "route-pickup": "basket", "route-unpack": "tray-settle",
};

const soundEvent = "kitty-activity-sound";
const storageKey = "kitty-audio-options-v1";
const midi = (note: number) => 440 * 2 ** ((note - 69) / 12);

// Original short melodies and their bass lines. The scene chooses the score.
const SCORE = {
  room: {
    melody: [72, 76, 79, 76, 74, 77, 81, 77, 72, 76, 79, 84, 81, 77, 76, 72,
      69, 72, 76, 72, 67, 71, 74, 71, 72, 76, 79, 76, 77, 74, 71, 72],
    bass: [48, 53, 48, 53, 45, 43, 48, 43],
  },
  village: {
    melody: [67, 71, 74, 76, 74, 72, 69, 72, 71, 74, 79, 76, 74, 69, 72, 74,
      76, 72, 79, 81, 79, 76, 74, 72, 71, 74, 76, 74, 69, 72, 71, 67],
    bass: [43, 48, 43, 50, 48, 48, 43, 50],
  },
  adventure: {
    melody: [69, 72, 76, 81, 79, 76, 74, 71, 69, 72, 76, 72, 67, 71, 74, 76,
      77, 74, 69, 74, 76, 72, 67, 72, 71, 74, 79, 74, 72, 71, 67, 69],
    bass: [45, 43, 45, 43, 41, 48, 43, 45],
  },
};

const OUTING_SCORE = {
  waltz: {
    melody: [72, 76, 79, 81, 79, 76, 74, 77, 81, 84, 81, 77, 76, 74, 72, 67],
    bass: [48, 53, 50, 43],
  },
  garden: {
    melody: [76, 79, 84, 79, 77, 81, 86, 81, 74, 77, 81, 77, 72, 76, 79, 72],
    bass: [48, 53, 50, 48],
  },
};

function readOptions(): AudioOptions {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(storageKey) || "null"); } catch {}
  return { music: saved?.music !== false, effects: saved?.effects !== false, voice: saved?.voice !== false };
}

export function playActivitySound(cue: Cue) {
  window.dispatchEvent(new CustomEvent<Cue>(soundEvent, { detail: cue }));
}

export class CozyAudio extends RoomSound {
  area: Area = "room";
  options: AudioOptions = readOptions();

  setArea(area: Area) {
    if (this.area === area) return;
    this.area = area;
    this.step = 0;
  }

  playDuet(tune: NonNullable<VisitExtras["tune"]>, now: number) {
    for (const role of ["host", "guest"] as const) {
      const rhythm = tune.rhythms[role];
      if (!rhythm) continue;
      const notes = TUNE_INSTRUMENTS[role].notes;
      RHYTHMS[rhythm].beats.forEach((beat, index) => {
        const start = tune.playAt + beat * TUNE_BEAT_MS;
        if (start < now - 100) return;
        const delay = Math.max(0, (start - now) / 1000);
        this.note(midi(notes[index % notes.length]), role === "host" ? 0.051 : 0.028,
          role === "host" ? 0.65 : 0.41, delay);
      });
    }
  }

  override musicNote() {
    if (document.hidden || !this.options.music) return;
    const visit = useVisitsStore.getState();
    const tune = useVillageProjects.getState().view?.extras?.tune;
    if (this.area === "village" && tune?.playAt && sameExtraVisit(tune, visit.roomId) &&
        visitTime() + visit.clockOffset < tune.playAt + TUNE_DURATION) return;
    const outing = this.area === "village" ? useVisitsStore.getState().outing : null;
    const spot = outing?.spot && OUTING_SPOTS[outing.spot];
    const pos = useVillageMotion.getState().position;
    const song = spot && !outing?.saved && Math.hypot(pos.x - spot.x, pos.z - spot.z) < 3.15 ? outing?.music : null;
    if (song === "quiet") return;
    const { melody, bass } = song ? OUTING_SCORE[song] : SCORE[this.area];
    const beat = this.step++ % melody.length;
    const level = useVoiceCall.getState().phase === "connected" ? 0.3 : 1;
    this.note(midi(melody[beat]), level * (this.area === "room" ? 0.012 : 0.015), 1.06);
    if (beat % 4 === 0) {
      const root = bass[Math.floor(beat / 4)];
      this.note(midi(root), level * 0.009, 1.95);
      this.note(midi(root + 19), level * 0.005, 1.44, 0.21);
    }
    if (this.area === "village" && beat % 4 === 2)
      this.note(midi(melody[(beat + 1) % melody.length] - 12), level * 0.006, 0.48, 0.31);
  }

  override footstep() {
    if (this.options.effects) super.footstep();
  }

  surfaceStep(surface: Surface, foot: number) {
    if (!this.options.effects || document.hidden) return;
    const { base, texture, release, volume } = {
      wood: { base: 156, texture: 380, release: 0.105, volume: 0.018 },
      rug: { base: 108, texture: 170, release: 0.075, volume: 0.011 },
      stone: { base: 185, texture: 610, release: 0.12, volume: 0.019 },
      grass: { base: 128, texture: 245, release: 0.09, volume: 0.013 },
    }[surface];
    this.note(base + foot * 18, volume, release);
    this.note(texture + foot * 34, volume * 0.36, release * 0.54, 0.009);
  }

  override chime(kind: string) {
    if (this.options.effects) super.chime(kind);
  }

  private texture(seconds: number, center: number, volume: number, delay = 0) {
    const audio = this.context as AudioContext | null;
    if (!this.enabled || audio?.state !== "running" || this.voices.size >= 12) return;
    const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * seconds), audio.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const fade = audio.createGain();
    const at = audio.currentTime + delay;
    source.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(center, at);
    filter.frequency.exponentialRampToValueAtTime(center * 0.58, at + seconds);
    fade.gain.setValueAtTime(0.0001, at);
    fade.gain.exponentialRampToValueAtTime(volume, at + 0.018);
    fade.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    source.connect(filter);
    filter.connect(fade);
    fade.connect(audio.destination);
    this.voices.add(source);
    source.onended = () => {
      this.voices.delete(source);
      source.disconnect();
      filter.disconnect();
      fade.disconnect();
    };
    source.start(at);
  }

  cue(cue: Cue) {
    if (!this.options.effects || document.hidden) return;
    if (cue === "door") {
      this.note(587, 0.024, 0.32);
      this.note(784, 0.018, 0.46, 0.10);
    } else if (cue === "shutter") {
      this.note(155, 0.021, 0.053);
      this.note(310, 0.013, 0.064, 0.048);
      this.note(1047, 0.012, 0.21, 0.11);
    } else if (cue === "stir") {
      this.note(210, 0.014, 0.085);
      this.note(172, 0.010, 0.11, 0.095);
    } else if (cue === "oven") {
      this.note(659, 0.023, 0.57);
      this.note(880, 0.018, 0.7, 0.12);
    } else if (cue === "tumbler") {
      this.note(230, 0.029, 0.08);
      this.note(628, 0.017, 0.31, 0.055);
    } else if (cue === "keepsake") {
      this.note(659, 0.027, 0.68);
      this.note(988, 0.019, 0.76, 0.14);
      this.note(1318, 0.017, 0.8, 0.27);
    } else if (cue === "spill") {
      this.note(210, 0.024, 0.15);
      this.note(151, 0.02, 0.28, 0.07);
    } else if (cue === "bell") {
      this.note(784, 0.025, 0.72);
      this.note(1175, 0.013, 0.63, 0.02);
      this.note(988, 0.02, 0.76, 0.16);
    } else if (cue === "hide-start") {
      this.note(587, 0.025, 0.27);
      this.note(392, 0.021, 0.35, 0.14);
    } else if (cue === "seek-start") {
      this.note(523, 0.025, 0.23);
      this.note(784, 0.022, 0.33, 0.12);
    } else if (cue === "chase-start") {
      this.note(698, 0.038, 0.55);
      this.note(1397, 0.022, 0.43);
      this.note(2093, 0.011, 0.24);
    } else if (cue === "tray-settle") {
      this.texture(0.15, 510, 0.023);
      this.note(136, 0.031, 0.16);
      this.note(477, 0.021, 0.21, 0.046);
      this.note(643, 0.010, 0.18, 0.083);
    } else if (cue === "water-soil") {
      this.texture(0.42, 870, 0.029);
      this.texture(0.25, 1930, 0.018, 0.089);
      this.note(715, 0.008, 0.15, 0.26);
    } else if (cue === "basket") {
      this.texture(0.18, 890, 0.022);
      this.note(249, 0.013, 0.13, 0.09);
    } else if (cue === "lantern") {
      this.note(1047, 0.017, 0.41);
      this.note(1319, 0.012, 0.45, 0.09);
    } else if (cue === "crumble") {
      this.texture(0.2, 2370, 0.025);
      this.texture(0.21, 1590, 0.018, 0.14);
      this.note(831, 0.013, 0.31, 0.29);
    } else if (cue === "plate") {
      this.note(415, 0.014, 0.12);
      this.note(1245, 0.009, 0.19, 0.023);
    } else if (cue === "pour") {
      this.texture(0.62, 1560, 0.024);
      this.note(466, 0.009, 0.15, 0.21);
      this.note(552, 0.008, 0.14, 0.42);
    } else if (cue === "sip") {
      this.texture(0.28, 970, 0.016);
    } else if (cue === "crunch") {
      this.texture(0.14, 2320, 0.035);
      this.texture(0.12, 1840, 0.019, 0.092);
    } else if (cue === "icing") {
      this.note(988, 0.012, 0.16);
      this.note(1175, 0.009, 0.22, 0.08);
    } else if (cue === "cheers") {
      this.note(1319, 0.018, 0.62);
      this.note(1760, 0.010, 0.44, 0.05);
    }
  }

  speak(dialogue: Story) {
    if (!this.enabled || !this.options.voice || document.hidden ||
        !globalThis.speechSynthesis || !globalThis.SpeechSynthesisUtterance) return;
    try {
      const speech = globalThis.speechSynthesis;
      const line = new SpeechSynthesisUtterance(dialogue.text);
      line.lang = "en-US";
      line.rate = 0.94;
      line.pitch = dialogue.speaker === "Momo" ? 1.13 : dialogue.speaker === "Pip" ? 0.97 : 1.04;
      line.volume = 0.85;
      const voices = speech.getVoices();
      const english = voices.filter((voice) => voice.localService && voice.lang.toLowerCase().startsWith("en"));
      const choice = english.find((v) => v.default) ?? english[0];
      if (choice) line.voice = choice;
      speech.cancel();
      speech.speak(line);
    } catch {}
  }

  quietVoice() { globalThis.speechSynthesis?.cancel(); }

  override stop() {
    super.stop();
    this.quietVoice();
  }
}

export function useCozyAudio(area: Area, rain: boolean, dialogue: Story | null) {
  const sound = useMemo(() => new CozyAudio(), []);
  const [enabled, setEnabled] = useState(false);
  const [options, setOptions] = useState(() => sound.options);
  const lastArea = useRef(area);
  const lastDuet = useRef(0);
  useEffect(() => {
    if (!enabled || !options.effects || area !== "village") return;
    const play = () => {
      const visit = useVisitsStore.getState();
      const tune = useVillageProjects.getState().view?.extras?.tune;
      const now = visitTime() + visit.clockOffset;
      if (document.hidden || !tune?.playAt || !sameExtraVisit(tune, visit.roomId) ||
          tune.playAt === lastDuet.current || now > tune.playAt + TUNE_DURATION) return;
      lastDuet.current = tune.playAt;
      sound.playDuet(tune, now);
    };
    const remove = useVillageProjects.subscribe(play);
    play();
    return remove;
  }, [sound, area, enabled, options.effects]);

  useEffect(() => {
    sound.setArea(area);
    if (lastArea.current !== area && (area === "room" || lastArea.current === "room"))
      sound.cue("door");
    lastArea.current = area;
  }, [sound, area]);
  useEffect(() => {
    sound.setRain(rain && options.effects);
  }, [sound, rain, options.effects, enabled]);
  useEffect(() => {
    if (dialogue && enabled && options.voice) sound.speak(dialogue);
    else sound.quietVoice();
    return () => sound.quietVoice();
  }, [sound, dialogue, enabled, options.voice]);
  useEffect(() => {
    const play = (event: Event) => sound.cue((event as CustomEvent<Cue>).detail);
    const visible = () => {
      if (document.hidden) {
        sound.suspend();
        sound.quietVoice();
      } else sound.resume();
    };
    let lastStep = 0, foot = 0;
    const step = (speed: number, surface: Surface) => {
      const now = performance.now();
      if (speed > 0.8 && now - lastStep > 340) {
        lastStep = now;
        foot = 1 - foot;
        sound.surfaceStep(surface, foot);
      }
    };
    const home = useHomeMotion.subscribe((state) => {
      if (sound.area === "room") step(state.speed, homeFloorHeight(state.position) >= 0.2 ? "rug" : "wood");
    });
    const village = useVillageMotion.subscribe((state) => {
      if (sound.area === "village") step(state.speed, onVillagePath(state.position) ? "stone" : "grass");
    });
    const voice = useVoiceCall.subscribe((state, previous) => {
      if (state.phase === "incoming" && previous.phase !== "incoming" && !document.hidden)
        sound.chime("arrival");
    });
    const projects = useVillageProjects.subscribe((state, previous) => {
      const visit = useVisitsStore.getState();
      if (sound.area !== "village" || visit.status !== "online" || !previous.view || previous.view.revision === state.view?.revision) return;
      const now = visitTime() + visit.clockOffset;
      for (const player of ["host", "guest"] as const) {
        const work = state.view?.eventWork?.[player];
        const cue = work?.action && projectSounds[work.action];
        if (work && cue && work.at > (previous.view.eventWork?.[player]?.at ?? 0) && now - work.at < 2000)
          sound.cue(cue);
      }
    });
    const dash = useVisitsStore.subscribe((state, previous) => {
      if (previous.hideDash?.phase === "chase" && state.hideDash?.result === "bell")
        sound.cue("bell");
      const sameVisit = state.roomId && state.roomId === previous.roomId && previous.status === "online";
      const phase = state.hideDash?.phase;
      if (sameVisit && state.role && phase !== previous.hideDash?.phase) {
        const hider = state.role === state.hideDash?.hider;
        if (phase === "hiding" && hider) sound.cue("hide-start");
        else if (phase === "seeking" && !hider) sound.cue("seek-start");
        else if (phase === "chase") sound.cue("chase-start");
      }
      if (sameVisit) {
        if (state.picnicPourAt > previous.picnicPourAt) sound.cue("pour");
        else if (state.picnic.some((laid, index) => laid && !previous.picnic[index])) sound.cue("plate");
        if ((["host", "guest"] as const).some((role) => !previous.picnicTasted[role] && state.picnicTasted[role]))
          sound.cue("crunch");
      }
      if (sameVisit && state.bakeCarry && previous.bakeCarry?.round === state.bakeCarry.round) {
        const round = state.bakeCarry, prior = previous.bakeCarry;
        if (round.menu?.batch === "sundae" && prior.menu?.batch !== "sundae") sound.cue("crumble");
        else if ((round.phase === "serve" && prior.phase === "carry") || (round.shelter?.underCover && !prior.shelter?.underCover))
          sound.cue("tray-settle");
        else if (round.steadiedAt && round.steadiedAt !== prior.steadiedAt) sound.cue("tray-settle");
        else if (round.spills > prior.spills) sound.cue("spill");
        else if (["lift", "finish-tray"].includes(round.phase) && prior.phase === "oven") sound.cue("oven");
        else if (["done", "close-picnic"].includes(round.phase) && prior.phase === "toast") sound.cue("cheers");
        else if ((["host", "guest"] as const).some((role) => !prior.tasted?.[role] && round.tasted?.[role])) sound.cue("crunch");
        else if ((["host", "guest"] as const).some((role) => !prior.served[role] && round.served[role])) {
          sound.cue("plate");
          sound.cue("pour");
        } else if (round.icing && round.icing !== prior.icing) sound.cue("icing");
        else if (round.trayReady && !prior.trayReady) sound.cue("tray-settle");
        else if (round.step > prior.step) sound.cue("stir");
      }
      if (previous.keepsakeBox?.round === state.keepsakeBox?.round && state.keepsakeBox) {
        if (previous.keepsakeBox?.phase === "opening" && state.keepsakeBox.phase === "open")
          sound.cue("keepsake");
        else if (previous.keepsakeBox && ["host", "guest"].some((id) =>
          !previous.keepsakeBox?.solved[id] && state.keepsakeBox?.solved[id])) sound.cue("tumbler");
      }
    });
    window.addEventListener(soundEvent, play);
    document.addEventListener("visibilitychange", visible);
    return () => {
      home();
      village();
      voice();
      dash();
      projects();
      sound.stop();
      window.removeEventListener(soundEvent, play);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [sound]);

  function toggle(wanted: boolean) {
    if (sound.enabled !== wanted) void sound.toggle().then(setEnabled);
  }

  function update(channel: Channel, wanted: boolean) {
    const next = { ...sound.options, [channel]: wanted };
    sound.options = next;
    setOptions(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch {}
  }

  return { sound, enabled, options, toggle, update };
}
