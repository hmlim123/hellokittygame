export const MAX_VISIT_MESSAGE_BYTES = 4096;
export const MAX_VOICE_MESSAGE_BYTES = 16384;

export function visitVoiceSignal(input) {
  if (
    typeof input?.callId !== "string" ||
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(input.callId)
  ) return null;
  const { callId, kind } = input;
  if (kind === "offer" || kind === "answer") {
    const { sdp } = input;
    if (
      typeof sdp !== "string" ||
      sdp.length > 11000 ||
      !sdp.startsWith("v=0\r\n") ||
      !/^[\t\r\n -~]+$/.test(sdp) ||
      sdp.split(/\r\n|\n/).filter((line) => line.startsWith("m=")).length !== 1 ||
      !/^m=audio \d+ UDP\/TLS\/RTP\/SAVPF /m.test(sdp)
    ) return null;
    return { type: "voice", callId, kind, sdp };
  }
  if (["invite", "accept", "decline", "hangup", "mute", "unmute"].includes(kind))
    return { type: "voice", callId, kind };
  return null;
}
