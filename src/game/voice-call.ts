import { create } from "zustand";
import { visitVoiceSignal } from "../../shared/visit-voice.mjs";

export type VoiceSignal = NonNullable<ReturnType<typeof visitVoiceSignal>>;
type VoicePhase = "idle" | "incoming" | "preparing" | "outgoing" | "connecting" | "connected";
type VoiceContext = {
  role: "host" | "guest";
  send: (signal: VoiceSignal) => void;
};
type VoiceState = {
  phase: VoicePhase;
  muted: boolean;
  peerMuted: boolean;
  localSpeaking: boolean;
  peerSpeaking: boolean;
  needsPlayback: boolean;
  notice: string;
};
type SpeakerMeter = { analyser: AnalyserNode; samples: Uint8Array<ArrayBuffer> };
type Call = {
  id: string;
  initiated: boolean;
  context: VoiceContext;
  stream?: MediaStream;
  peer?: RTCPeerConnection;
  playback?: HTMLAudioElement;
  audio?: AudioContext;
  localMeter?: SpeakerMeter;
  remoteMeter?: SpeakerMeter;
  meterTimer?: ReturnType<typeof setInterval>;
  deadline?: ReturnType<typeof setTimeout>;
  disconnectTimeout?: ReturnType<typeof setTimeout>;
  cancelGathering?: () => void;
};

export const useVoiceCall = create<VoiceState>(() => ({
  phase: "idle",
  muted: false,
  peerMuted: false,
  localSpeaking: false,
  peerSpeaking: false,
  needsPlayback: false,
  notice: "",
}));

let active: Call | undefined;

export function voiceCallSupported() {
  return typeof RTCPeerConnection !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

function send(call: Call, kind: string, sdp?: string) {
  call.context.send({ type: "voice", callId: call.id, kind, ...(sdp ? { sdp } : {}) });
}

function finish(call: Call, notice: string, notify?: "decline" | "hangup") {
  if (active !== call) return;
  const phase = useVoiceCall.getState().phase;
  active = undefined;
  if (notify && !(phase === "preparing" && call.initiated)) send(call, notify);
  clearTimeout(call.deadline);
  clearTimeout(call.disconnectTimeout);
  clearInterval(call.meterTimer);
  call.cancelGathering?.();
  call.stream?.getTracks().forEach((track) => track.stop());
  call.peer?.close();
  if (call.playback) {
    call.playback.pause();
    call.playback.srcObject = null;
    call.playback.remove();
  }
  if (call.audio) void call.audio.close().catch(() => {});
  useVoiceCall.setState({
    phase: "idle", muted: false, peerMuted: false, localSpeaking: false, peerSpeaking: false,
    needsPlayback: false, notice,
  });
}

function deadline(call: Call, delay: number, message: string) {
  clearTimeout(call.deadline);
  call.deadline = setTimeout(() => finish(call, message, "hangup"), delay);
}

function initAudio(call: Call) {
  const playback = document.createElement("audio");
  playback.autoplay = true;
  playback.setAttribute("playsinline", "");
  playback.hidden = true;
  document.body.append(playback);
  call.playback = playback;
  try {
    call.audio = new AudioContext();
    void call.audio.resume().catch(() => {});
  } catch {
    // Playback and microphone work without the optional speaking indicators.
  }
}

function meter(call: Call, stream: MediaStream): SpeakerMeter | undefined {
  if (!call.audio) return;
  const analyser = call.audio.createAnalyser();
  analyser.fftSize = 512;
  call.audio.createMediaStreamSource(stream).connect(analyser);
  return { analyser, samples: new Uint8Array(analyser.fftSize) };
}

function isSpeaking(value?: SpeakerMeter) {
  if (!value) return false;
  value.analyser.getByteTimeDomainData(value.samples);
  let energy = 0;
  for (const sample of value.samples) energy += (sample - 128) ** 2;
  return energy / value.samples.length > 12;
}

function startMeters(call: Call) {
  call.meterTimer = setInterval(() => {
    const state = useVoiceCall.getState();
    const localSpeaking = !state.muted && isSpeaking(call.localMeter);
    const peerSpeaking = isSpeaking(call.remoteMeter);
    if (localSpeaking !== state.localSpeaking || peerSpeaking !== state.peerSpeaking)
      useVoiceCall.setState({ localSpeaking, peerSpeaking });
  }, 160);
}

async function requestMic(call: Call) {
  initAudio(call);
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: false,
    });
    if (active !== call) {
      stream.getTracks().forEach((track) => track.stop());
      return false;
    }
    call.stream = stream;
    stream.getAudioTracks()[0].onended = () =>
      finish(call, "Your microphone disconnected. Start a new call when it’s ready.", "hangup");
    return true;
  } catch (error) {
    finish(
      call,
      error instanceof DOMException && error.name === "NotAllowedError"
        ? "Microphone access was denied. Allow it in your browser and try again."
        : "Your microphone couldn’t start. Check your microphone and try again.",
      call.initiated ? "hangup" : "decline",
    );
    return false;
  }
}

async function playAudio(call: Call) {
  const playback = call.playback;
  if (!playback?.srcObject) return;
  try {
    await playback.play();
    if (active === call) useVoiceCall.setState({ needsPlayback: false });
  } catch {
    if (active === call) useVoiceCall.setState({ needsPlayback: true });
  }
}

function createPeer(call: Call) {
  const peer = new RTCPeerConnection({
    iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }],
  });
  call.peer = peer;
  const stream = call.stream!;
  for (const track of stream.getAudioTracks()) peer.addTrack(track, stream);
  peer.ontrack = ({ track }) => {
    if (active !== call || track.kind !== "audio" || !call.playback) return;
    const remote = new MediaStream([track]);
    call.playback.srcObject = remote;
    call.remoteMeter = meter(call, remote);
    void playAudio(call);
  };
  peer.onconnectionstatechange = () => {
    if (active !== call) return;
    clearTimeout(call.disconnectTimeout);
    if (peer.connectionState === "connected") {
      clearTimeout(call.deadline);
      if (!call.meterTimer) {
        call.localMeter = meter(call, stream);
        startMeters(call);
      }
      useVoiceCall.setState({ phase: "connected", notice: "" });
    } else if (peer.connectionState === "disconnected") {
      useVoiceCall.setState({ phase: "connecting", localSpeaking: false, peerSpeaking: false });
      call.disconnectTimeout = setTimeout(() => {
        finish(call, "The voice connection dropped. Try starting another call.", "hangup");
      }, 8000);
    } else if (peer.connectionState === "failed") {
      finish(call, "The voice connection couldn’t get through. Try another Wi-Fi or mobile network.", "hangup");
    }
  };
  return peer;
}

// Send one complete description per person, keeping ICE setup out of the
// movement socket's realtime traffic.
async function sendDescription(call: Call, peer: RTCPeerConnection, kind: "offer" | "answer") {
  const description = kind === "offer" ? await peer.createOffer() : await peer.createAnswer();
  if (active !== call) return;
  await peer.setLocalDescription(description);
  if (active !== call) return;
  if (peer.iceGatheringState !== "complete") {
    await new Promise<void>((resolve) => {
      const stop = () => {
        clearTimeout(timer);
        peer.removeEventListener("icegatheringstatechange", update);
        call.cancelGathering = undefined;
        resolve();
      };
      const update = () => { if (peer.iceGatheringState === "complete") stop(); };
      const timer = setTimeout(stop, 6500);
      call.cancelGathering = stop;
      peer.addEventListener("icegatheringstatechange", update);
    });
  }
  const sdp = peer.localDescription?.sdp;
  if (active !== call) return;
  if (!visitVoiceSignal({ callId: call.id, kind, sdp })) throw new Error("Invalid voice description");
  send(call, kind, sdp);
}

export async function startVoiceCall(context: VoiceContext) {
  if (active || !voiceCallSupported()) return;
  const call: Call = { id: crypto.randomUUID(), context, initiated: true };
  active = call;
  useVoiceCall.setState({ phase: "preparing", notice: "" });
  if (!await requestMic(call) || active !== call) return;
  // The microphone can be opened locally to request permission. No media is sent
  // until the other person accepts and a peer connection is created.
  useVoiceCall.setState({ phase: "outgoing" });
  deadline(call, 45000, "The call wasn’t answered.");
  send(call, "invite");
}

export async function acceptVoiceCall() {
  const call = active;
  if (!call || useVoiceCall.getState().phase !== "incoming") return;
  clearTimeout(call.deadline);
  useVoiceCall.setState({ phase: "preparing" });
  deadline(call, 40000, "Microphone permission took too long. Try the call again.");
  if (!await requestMic(call) || active !== call) return;
  useVoiceCall.setState({ phase: "connecting" });
  deadline(call, 30000, "The call couldn’t connect. Try another Wi-Fi or mobile network.");
  send(call, "accept");
}

export async function receiveVoiceSignal(input: unknown, context: VoiceContext) {
  const signal = visitVoiceSignal(input);
  if (!signal || !voiceCallSupported()) return;
  let call = active;
  const { kind, callId, sdp } = signal;
  const phase = useVoiceCall.getState().phase;
  if (kind === "invite") {
    if (call?.id === callId) return;
    if (call) {
      // If both tap Call at once, settle on the host's invitation.
      if (call.initiated && context.role === "guest" && ["preparing", "outgoing"].includes(phase))
        finish(call, "", "hangup");
      else {
        context.send({ type: "voice", callId, kind: "hangup" });
        return;
      }
    }
    call = { id: callId, context, initiated: false };
    active = call;
    useVoiceCall.setState({ phase: "incoming", notice: "" });
    deadline(call, 45000, "The call invitation expired.");
    return;
  }
  if (!call || callId !== call.id) return;
  if (kind === "mute" || kind === "unmute") {
    if (phase === "connecting" || phase === "connected")
      useVoiceCall.setState({ peerMuted: kind === "mute", peerSpeaking: false });
    return;
  }
  if (kind === "hangup" || kind === "decline") {
    finish(call, kind === "decline" ? "Your friend passed on the call." : "Your friend ended the call.");
    return;
  }
  try {
    if (kind === "accept" && call.initiated && phase === "outgoing") {
      useVoiceCall.setState({ phase: "connecting" });
      deadline(call, 30000, "The call couldn’t connect. Try another Wi-Fi or mobile network.");
      await sendDescription(call, createPeer(call), "offer");
    } else if (kind === "offer" && !call.initiated && phase === "connecting" && !call.peer && sdp) {
      const peer = createPeer(call);
      await peer.setRemoteDescription({ type: "offer", sdp });
      if (active === call) await sendDescription(call, peer, "answer");
    } else if (kind === "answer" && call.initiated && phase === "connecting" &&
        call.peer?.signalingState === "have-local-offer" && sdp) {
      await call.peer.setRemoteDescription({ type: "answer", sdp });
    }
  } catch {
    finish(call, "The voice connection couldn’t start. Please try again.", "hangup");
  }
}

export function leaveVoiceCall() {
  if (!active) return;
  const incoming = useVoiceCall.getState().phase === "incoming";
  finish(active, incoming ? "" : "You left the call.", incoming ? "decline" : "hangup");
}

export function stopVoiceCall() {
  if (active) finish(active, "The visit connection ended the call.", "hangup");
}

export function pauseVoiceCall() {
  if (active) finish(active, "Call paused. Your mic is off. Start a new call when you’re both back.");
}

export function toggleVoiceMute() {
  if (!active?.stream) return;
  const muted = !useVoiceCall.getState().muted;
  for (const track of active.stream.getAudioTracks()) track.enabled = !muted;
  useVoiceCall.setState({ muted, localSpeaking: false });
  send(active, muted ? "mute" : "unmute");
}

export function resumeVoiceAudio() {
  if (!active) return;
  if (active.audio) void active.audio.resume().catch(() => {});
  void playAudio(active);
}
