import { GuestbookEntryButton } from "./Guestbook";
import { KeepsakeBoxEntry } from "./KeepsakeBox";
import { useState } from "react";
import { unpackHousePose } from "../game/home-visit";
import { useVisitsStore } from "../game/visits";

export function HomeVisitControls() {
  const visit = useVisitsStore((s) => s.status);
  const partner = useVisitsStore((s) => s.players.find((p) => p.id !== s.role && p.connected));
  const [chat, setChat] = useState(false);
  const [message, setMessage] = useState("");
  const connected = visit === "online";
  return <div className="home-visit-controls" aria-label="House visit">
    <p role="status">{!connected ? "Reconnecting your house visit…"
      : partner?.area === "home" && unpackHousePose(partner) ? `${partner.name} is here with you.`
        : "Kitty’s house is open to your visit."}</p>
    <KeepsakeBoxEntry />
    <GuestbookEntryButton />
    <button disabled={!connected} aria-expanded={chat} onClick={() => setChat(!chat)}>Chat</button>
    {chat && <form className="visit-chat-form" onSubmit={(event) => {
      event.preventDefault();
      if (!connected || !message.trim()) return;
      useVisitsStore.getState().sendChat(message);
      setMessage("");
      setChat(false);
    }}>
      <input aria-label="Message in Kitty’s house" maxLength={240} value={message}
        onChange={(event) => setMessage(event.currentTarget.value)} />
      <button disabled={!connected || !message.trim()} type="submit">Send</button>
    </form>}
  </div>;
}
