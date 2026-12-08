import { sendVisitVoice, useVisitsStore } from "../game/visits";
import {
  acceptVoiceCall, leaveVoiceCall, resumeVoiceAudio, startVoiceCall,
  toggleVoiceMute, useVoiceCall, voiceCallSupported,
} from "../game/voice-call";
import "../voice-call.css";

export function VisitVoice() {
  const role = useVisitsStore((state) => state.role);
  const available = useVisitsStore((state) => state.voiceAvailable);
  const online = useVisitsStore((state) => state.status === "online" && state.voiceAvailable);
  const partner = useVisitsStore((state) =>
    state.players.find((player) => player.id !== state.role && player.connected)?.name,
  );
  const { phase, muted, peerMuted, localSpeaking, peerSpeaking, needsPlayback, notice } = useVoiceCall();
  if (!role || !available) return null;

  const friend = partner || (role === "host" ? "My Melody" : "Nancy");
  const connected = phase === "connected";
  const supported = voiceCallSupported();
  const status = {
    idle: notice || (!online || !partner ? "Waiting for both players. Your mic is off."
      : supported ? "Ready to call. Your mic is off." : "Voice calls need a browser with microphone access."),
    incoming: `${friend} is calling.`,
    preparing: "Allow microphone access to continue.",
    outgoing: `Calling ${friend}…`,
    connecting: "Connecting your voices…",
    connected: "Voice connected",
  }[phase];

  return (
    <section
      className="visit-voice"
      aria-label="Private voice call"
      data-call-active={phase !== "idle"}
    >
      <div className="visit-voice-info">
        <div className="visit-voice-title">
          <PhoneIcon />
          <strong>Voice call</strong>
        </div>
        {status && <p role="status">{status}</p>}
        {connected && needsPlayback && <p role="status">Tap Play voice audio to hear {friend}.</p>}
        {connected && (
          <div className="visit-voice-players" aria-label="Call participants">
            <span data-speaking={localSpeaking}>
              <i aria-hidden="true" />{muted ? "You · muted" : "You"}
            </span>
            <span data-speaking={!peerMuted && peerSpeaking}>
              <i aria-hidden="true" />{peerMuted ? `${friend} · muted` : friend}
            </span>
          </div>
        )}
      </div>
      <div className="visit-voice-actions">
        {phase === "idle" && online && partner && supported && (
          <button onClick={() => void startVoiceCall({ role, send: sendVisitVoice })}>
            Call {friend}
          </button>
        )}
        {phase === "incoming" && (
          <>
            <button onClick={() => void acceptVoiceCall()}>Accept call</button>
            <button onClick={leaveVoiceCall}>Decline</button>
          </>
        )}
        {(connected || phase === "connecting") && (
          <>
            {needsPlayback && <button onClick={resumeVoiceAudio}>Play voice audio</button>}
            <button aria-pressed={muted} onClick={toggleVoiceMute}>
              {muted ? "Unmute mic" : "Mute mic"}
            </button>
          </>
        )}
        {["preparing", "outgoing", "connecting", "connected"].includes(phase) && (
          <button className="visit-voice-end" onClick={leaveVoiceCall}>
            {connected ? "Leave call" : "Cancel call"}
          </button>
        )}
      </div>
    </section>
  );
}

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" width="17" height="17">
      <path
        d="M8 3.5 5.5 5C4.2 5.8 4 7 4.5 8.5c1.8 5.2 5.8 9.2 11 11 1.5.5 2.7.3 3.5-1l1.5-2.5-4.5-3-2 2a12 12 0 0 1-5-5l2-2z"
        fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"
      />
    </svg>
  );
}
