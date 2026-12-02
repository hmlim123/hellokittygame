import { useEffect, useRef, useState } from "react";
import { useVoiceCall } from "../game/voice-call";
import { useVisitsStore, type VisitPlayer } from "../game/visits";

export function VillageSpeech({
  role,
  name,
}: {
  role: VisitPlayer["id"];
  name?: string;
}) {
  const own = useVisitsStore((s) => s.role === role);
  const speaking = useVoiceCall((s) => s.phase === "connected" && (own ? s.localSpeaking : s.peerSpeaking));
  const ribbon = useVisitsStore((s) => s.hideDash?.phase === "chase" && s.hideDash.hider === role)
    ? <span className="hide-dash-runner-ribbon" aria-label="Chase ribbon">🎀</span>
    : null;
  const voice = speaking ? <i className="visitor-voice" aria-label="Speaking" /> : null;
  const line = useVisitsStore((s) =>
    s.chat.filter((message) => message.role === role).at(-1),
  );
  const seen = useRef(line?.id);
  const [speech, setSpeech] = useState("");
  useEffect(() => {
    if (!line || line.id === seen.current) return;
    seen.current = line.id;
    setSpeech(line.text);
    const timer = setTimeout(() => setSpeech(""), 6500);
    return () => clearTimeout(timer);
    // Position packets repeat the chat snapshot. Only new messages restart the timer.
  }, [line?.id]);
  return (
    <div className="village-speech" data-speaker={role}>
      {speech && (
        <span className="village-bubble" role="status">
          {speech}
        </span>
      )}
      {name ? <span className={`visitor-name ${role}`}>{voice}{ribbon}{name} ♡</span> : <>{voice}{ribbon}</>}
    </div>
  );
}
