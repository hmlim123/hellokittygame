# Nancy's game: production plan

Agreed with the user on 2026-10-29. This document preserves the plan between
sessions. Deliver and verify one milestone at a time, with a focused release
and a short explanation of what changed. The roadmap is not a claim that every
stage has already shipped.

## The long-term goal

> A cozy village you and Nancy can enjoy together, where it’s easy to know what to do, fun to help each other, and satisfying to see what your choices change.

1. **Make one visit feel great.** The café-to-picnic visit starts at Momo’s
   counter. Each player sees their next job. The tray goes to the picnic in
   one guided walk, both place settings arrive together, and Pip can thank
   each player for a plate left in the garden.
2. **Make the rest of the village just as easy to play.** Apply the same
   joining, turn, and resume cues to the garden picnic, Hide & Dash, and
   the festival. Give each activity its own reason to help and one result
   the pair can see.
3. **Build on the activities Nancy and Melody want to replay.** Use
   complete visits on their phones to find where players hesitate, what
   they enjoy, and what they choose again. Use the scrapbook and Together
   Corner to preserve the results of those visits.

### Café-to-picnic release

The walk-up invitation skips the activity picker. Each player makes one menu
pick, then the in-village action dock shows their current job. Both players
start the tray carry from the counter. The guide crosses its existing
waypoints automatically and leaves room for one shared steadying move.
Either player can serve both settings once seated. The shorter flow applies
to new picnic-menu rounds when both players support it. The three existing
café challenge orders retain their route and individual place-setting cards.

Pip thanks each account once per saved plate on that browser when it
approaches the garden. Browser journeys cover the walk from the invitation to
Pip, including the carry and two-way simulated voice audio. Physical phone
acceptance requires a visit with Nancy and Melody on their own devices.

### Finding your partner and returning to an activity

When one player uses tap-to-walk or follows a guide toward a landmark, the other
sees where they are headed and can walk there too. Hide & Dash keeps the
hider’s destination private. The village action offers watering at Pip’s
garden and serving at the festival stall when the player’s job is ready.
Inside Kitty’s house, the pair can use **Open the keepsake box**.

Recent partner actions stay on screen for up to 18 seconds. The resume prompt
uses saved progress to describe the player’s current café, picnic, or village
project step. Returning to the game after switching apps also shows the next
step when a shared activity is underway. **Practice with Momo** uses the
village café, lets Momo decorate, and lets the player return a pale batch to
the oven before bringing the cookies to the picnic.

### More ways to replay a village visit

- Pip’s garden makes the pair choose one crop for the picnic. The reader gets
  the planting clue and the planter picks and waters the bed. A surprise crop
  changes the tea or topping and can still be picked, prepared and tasted.
  The reader and planter switch on the next round.
- Hide & Dash uses a falling cue to hide, a rising cue to seek and a shared
  signal when the chase starts. The seeker sees the ribbon unlock countdown.
  The result screen offers a rematch with the roles swapped.
- Festival guests remember the pairing they liked. Returning guests ask for
  it by name, and the cook can offer a different pairing to see their reaction.
- Rain can reach the guided café picnic if the village is already rainy or if
  the pair chooses **Invite a rain shower**. One player gathers the cups and the
  other takes the tray. They set the same meal down under the café awning and
  continue from the saved step.

## Current priority · Nancy and My Melody playing together

The next milestone is a reliable private visit for Nancy as Hello Kitty and you
as My Melody, followed by more activities you can do together. The first
90 minutes focus on meeting, interacting, and finishing one picnic from two
devices. [Melody meeting plan](melody-meeting-plan.md)

## Current direction: Nancy’s cozy village

Agreed direction on 2026-11-09: evolve the game toward a Hello Kitty life
simulation inspired by Animal Crossing: New Horizons. The user finds the current
adventure concept confusing and wants an inviting village with NPCs, comfortable
phone controls and everyday activities. The v3.0.0 delivery record below tracks
the implementation and verification separately from hosting. Completeness and
polish take priority over adding a large feature catalogue.

The central loop is: leave home → meet a friend → choose a small activity →
bring home a keepsake → decorate or enjoy it with Kitty. Progress should feel
like making a home and getting to know friends. Use an original village layout
and the existing Blender characters, outfits, baking, gardening and room items.

### Village design

- An open, connected neighbourhood with visible landmarks: Nancy’s home, a
  central plaza, a café and a garden. Replace maze-like navigation and hidden
  arch/portal requirements with broad paths and clearly marked entrances.
- Momo and Pip have understandable places to visit, greetings, short requests
  and reactions to gifts. Introduce gentle wandering after stationary
  conversations and interaction selection work reliably.
- Offer one nearby contextual action and one optional current goal. Nancy can
  explore or spend time with friends without advancing a quest checklist.
- Design for phones first: responsive movement, forgiving tap targets, optional
  touch steering, a stable follow camera, readable dialogue and few open panels.
  Prototype tap-to-walk on navigable ground with obstacle avoidance and compare
  it against the existing steering controls before making it the default.
- Preserve Nancy’s progress, letter, outfits, earned friends and souvenirs when
  introducing the village. Existing dungeon stories can remain optional trips.

### Milestone: one complete village visit

Build one small, polished single-player village loop first: walk from home to
the plaza, greet Momo, choose a café or garden activity, receive one keepsake,
and return home to place it. Reuse existing activities and rewards. The village
must be understandable from its landmarks and nearby prompts, without requiring
the old dungeon route or an expanded menu system.

Acceptance: a new player can complete that loop on a phone-sized screen without
route instructions from the developer; touches select the intended NPC/action;
movement, camera and entrances behave consistently; rewards are granted once;
returning home and reloading retain progress. Review actual phone/Safari play
before claiming physical-device acceptance. Keep the room’s three main buttons.

### Milestone: private visits together

The user wants to join Nancy in the same village in the future. Plan private,
invite-only sessions for two people, each with a distinct avatar. Start with
seeing each other walk and wave, simple in-game chat, and one shared activity
such as baking or a picnic. Shared decorating and additional visitors can follow
after the two-person visit is dependable.

Avatar choice confirmed on 2026-11-12: the user wants to play as **My Melody**
and Nancy as **Hello Kitty**, with separate identities that can log in and meet
in the same private space. Keep character identity separate from outfits and
cosmetics. Preserve Nancy’s ownership/progress and use authenticated, invited
two-person visits when building this milestone. This records the intended roles;
it does not mark shared login, hosting or live visits as deployed.

This needs a realtime backend and durable shared session state alongside the
React/Three.js client. GitHub Pages can continue serving the game, but cannot
provide the multiplayer server by itself. Select a managed realtime service or
a small WebSocket server when implementing this milestone; do not imply a
provider, hosting or account flow has already been configured.

Define ownership before sharing rewards: Nancy keeps her home and personal
progress; a visitor cannot reset or overwrite them. The server validates shared
actions and grants rewards once. Test two independent clients, joining/leaving,
reconnection, simultaneous interactions and restoration after a disconnect.
Single-player play must continue to work when a friend is offline.

Agreed delivery order: clear village navigation and mobile controls → NPC
life and one complete home/activity/reward loop → polished decorating and visits
within the village → private two-person online visits. Validate each milestone
before increasing the map, activity count or multiplayer scope.

## Nancy and My Melody’s repeat visits · November 23, 2026

The draft adds a direct route to the shared picnic and Pip’s garden. Both
players can stay at the picnic table, raise their cups, and chat. Baking shows
whose turn it is, and shared photos keep their capture settings. During a
postcard walk, each player chooses a landmark and both help stamp the route.
During lantern evening, each player chooses and lights a lantern before the
village changes to sunset. [Meeting plan](melody-meeting-plan.md)

The postcard walk and lantern evening need the updated Cloudflare Worker.
The draft uses the same two accounts, existing SQLite binding, and saved
personal progress. The hosted visit on both players’ actual devices remains
the acceptance check. [Existing Worker update](private-visits-setup.md#updating-an-existing-village-for-v37)

## Shared village projects

**Village projects** opens below the scene. The same four activities are
available under **Activities → Village** during a visit.

- **Together Corner** gives Nancy and Melody a shared spot by the café or in
  Pip’s garden. Either can place or rearrange a bench, flowers, and lantern,
  and place a framed picnic photo from the journal.
- **Surprise delivery** lets an account leave one wrapped cookie and a short
  note at the other player’s door. The recipient can open it on a later visit.
- **Market visitor orders** gives one player a conversation with the customer
  and the other the packing job. Players can share clues in voice, chat, or
  written clue cards. The jobs rotate after the customer is served.
- **Rainy café window** has an indoor workbench with separate pastry and
  lighting/sign jobs. The published display stays in the street-facing window
  while a new display is being prepared.

Projects use the existing authenticated visit service and free SQLite storage.
They are stored on the village itself, so new invitations and service restarts
preserve them. Phone browser emulation and a physical two-phone visit are
tracked separately.

## Village festival and repeat visits

- The visit card offers one project suggestion. Either account can open the
  same saved activity and see its role, next station, and remaining tasks.
- Host a lantern tea party or a berry garden party. One player prepares
  the café special while the other chooses lights and writes the plaza sign.
  Serve two customers at the market, raise both cups at the picnic table,
  and save a closing group photo. If Together Corner was selected when the
  festival began, it is the photo location. The most recent photo is kept.
- For a garden picnic, plant and water a berry crop and an herb separately.
  Different plants ripen at different times. Pick them, choose recipes at the
  café, and serve the resulting food and drink at the picnic table.
- In delivery mode, the navigator pins each dry stop from a private map.
  The carrier walks the basket around the puddle, then both players unpack.
  Timed deliveries save a best time per route. Relaxed deliveries can be
  finished at the players’ own pace.
- Familiar visitors read signs, sit on the bench, and return to the market.
  Partners can see festival trays, lanterns, and baskets in the scene.

The projects use the existing private village service and checkpoint storage.
Automated checks cover both accounts on phone-sized viewports. Physical-phone
verification is tracked separately.

## Playing together on phones

Village projects share a step bar with progress, both roles, and one main
action. It stays in view above the choices while the player scrolls. Recipes,
growing options, and the navigator’s map open from details. The café,
picnic, photo album, Hide & Dash, and box puzzle also show progress in their
activity controls.

The **Come here** marker can be placed on a walkable spot or at the approach to
a village landmark. **On my way** replies in one tap and **Walk to marker**
gives the recipient a route. The wide camera keeps nearby partners in view
while they walk. Auto framing focuses the festival tray and picnic toast,
and the photo countdown uses its planned composition.

The picker offers quick activities, longer evenings, and projects in
progress, with estimated times and jobs. The shared scrapbook keeps up to
60 completed festival, garden, and delivery memories. Older saved
completions are included where the existing village record has them. Photos
load on request, and either account can pin a memory to Together Corner.

## Walk-up activities and shared breaks

At Momo’s café and the picnic table, the main village button offers the
nearby action. The café shows when you can join your partner, and the picnic
action walks you to your own seat. The existing E key uses the same action.

The café tray carries the chosen icing into the picnic. Tea pours into the
cups, and each player can taste a cookie and see the plate change. Mixing,
icing, serving, pouring, tasting and toasting have distinct effects.

Either player can pause Bake, Carry & Serve, Hide & Dash, the keepsake-box
puzzle, or an active timed delivery. The server pauses the activity and
preserves the choices and remaining time. Both players signal that they’re
ready. Delivery breaks keep the map pin and exclude break time from the
record. Voice and chat remain available throughout a break.

## A café menu chosen together

The café-to-picnic challenge offers a shared menu. The oven lead chooses a
cookie recipe while the other player chooses a tea. The lemon blossoms need
a warm glaze, and cocoa stars need to firm up. A cracked batch makes crumble
sundaes. The chosen tea and dessert travel through the same village activity
and appear on both plates.

Each player can taste their dessert. Packing leftovers and agreeing on how
to use them closes the visit. The scrapbook can keep a repeatable recipe or a
treat for later. Leaving a plate for Pip shows the dessert near the garden.
The tray handles follow the avatars’ paw anchors and the food moves from the
tray to the plate. Phone browser emulation and physical-device testing are
tracked separately.

## Picnic and baking in the village

The picnic’s cloth, cookies, tea and cup controls sit below the village scene.
Nancy and My Melody take separate seats, and either player can start **Cheers**
once both have tea at the table. The existing shared moment sends both cup poses
the same start time.

**Activities → Bake together** sends each player to their own spot at Momo’s café
counter. Nancy mixes, Melody decorates, and Nancy presents the cookies. Both can
then walk to the picnic and see the cookies on the table. The existing Worker
messages preserve shared progress and the visit’s separate personal saves.

## Café workshop and picnic

The café now frames both players' paws and the worktop on the same village
canvas. Nancy adds flour and butter, stirs the dough, and hands it to My Melody.
Melody cuts a heart, star and flower, matches each with its icing, and passes
the tray back. Nancy warms the tray in the oven and serves it at the picnic.
The bowl, icing, oven and finished tray show the result of each action. Both
browsers see the shared handoffs and the active character's timed performance.
Small preparation steps are local to the player doing that job. The Worker
continues to store the shared recipe turn and picnic progress.

Practice baking is reachable from the village and from the signed-in waiting
screen. One player can complete every step and set a practice picnic without
spending their gifts or changing the shared table. The original solo recipe
book and photo keepsakes still use the ordinary village and room flows.

## Bake, Carry & Serve

Start from **Activities → Bake, Carry & Serve** in a signed-in village
visit. Garden Tea, Berry Gathering and Cocoa Afternoon each have their
own ingredient lists, route landmarks and place settings. One person
reads the recipe card while the other adds ingredients at Momo’s café.
They swap halfway through. Players can call out the ingredients over
voice or share the card in the activity.

Choose who runs the oven when sending an order. The other player can
accept those jobs or swap them when accepting. The oven lead watches for
golden edges while the decorator sets out the cooling tray and picks
the icing. The icing appears on the cookies during the carry and at
the table. Both players see the oven lead take the tray out in the
village, with a caption for the handoff. An early pull can go back in. Overbaked cookies can still go to the picnic.
Both players grip the tray. They can steer their own characters or each
tap the route button to start walking together. Uneven movement tilts
the tray. They can steady it or stop to recover a fallen cookie. At the table they each match a cookie and
tea to their own picture card, then ready both cups for the toast.

Scores reflect recipe corrections, bake timing, spills and serving
corrections. The challenge uses the existing visit service and saves
the round at its milestones. Regular café baking and picnics are still
available in a visit. The new tray, oven, picnic table, and cup poses
appear in the existing 3D village.

## Village activity picker

The village has one **Activities** button with Food & Tea, Photos, Games, and
Village filters. Each shared activity opens from its own card. The picker
returns players to the same village view when they start baking, a round of
Hide & Dash, the photo album, or a picnic. Clue and petal prompts open the
relevant choices directly. The same picker offers baking and photo practice
when a player is on their own.

Bake, Carry & Serve shows the current step and offers visible cookie and tea
choices that work with touch or keyboard. Ending a round asks for confirmation
before clearing it for both players.

## Phone activity play

When both players are in the village, the Play together card opens the
activity picker, shows invitations, and offers to resume a shared activity.
The picker labels quick activities and multi-step rounds. Baking displays
each player’s turn and keeps the end-order action in Round options. The
village marks the route to the café and each player’s place at the counter.

On reconnect, the visit panel offers to resume the active round or return to
the picnic, café, or shared album. It describes the shared step already saved
by the visit. The album opens to its next unfinished shoot. Larger activity
controls are optional in Game settings and saved on the device.

At narrow phone widths, the picker fits its category filters on one row.
Shared village rounds keep the scene and steering above an independently
scrollable control panel in portrait. In short landscape layouts, the scene
and controls sit side by side. The panel returns to its start when the round
changes steps. Bake, Carry & Serve shows the ingredient grid while both
characters stay in view and keeps the current step visible when scrolling.

The phone checks cover a 320 × 568 shared cooking round with touch steering
and an 812 × 375 landscape layout. These are browser emulation checks.

## Playing in the village on phones

During baking, picnics, and album shoots, the bottom action bar stays visible
while ingredients, settings, and round options scroll independently. Tap the
oven, picnic furniture, or a marked album spot to walk there. Café captions
show the shared tray handoffs and the oven’s golden window. A finished café
order offers a replay or a picnic, and an album photo offers to walk to the
next shoot.

Each player confirms readiness before a shared photo. The visit server checks
that both players are in the same shoot and still in position before it sends
the common countdown time. Moving away, changing an album choice, or
reconnecting clears the ready confirmation. Existing albums and keepsakes
continue to load. Solo practice keeps its single shutter button.

## A picnic outing for Nancy and Melody

Start a picnic outing from Food & Tea. Nancy chooses a treat and sets it out.
Melody chooses the picnic table or Pip’s garden, the flowers, and the music.
Both walk to their own spots. The player setting out the flowers
places the bouquet in the scene while their partner sees a caption.
At their spots, both players can preview the shared close or wide framing
and pick their own expression, including a wink. They can fill up to three
photo slots. Either player can suggest retaking the selected favorite,
and the original is kept until both players are ready and a replacement
is captured. The favorite photo and picnic choices stay in the shared
keepsake journal, with one caption, note, and sticker per player. Both signed-in accounts can reopen the
journal from Kitty’s house after the visit ends.

Come here shares a temporary ground marker with the other player, with
one-tap walking directions and three quick replies. The Play together card
offers to join a picnic already underway. Café close-ups follow the icing and
oven steps, with a Wide view button to keep both players in frame.

## Joining and resuming a visit on phones

Nancy starts with **Invite Melody**, and Melody starts with **Join Nancy**.
The village guide shows a nearby landmark or what their partner is doing and
points to the relevant activity. A lost connection pauses the picnic controls.
Opening the same browser tab restores its active outing and the shared choices.
Picnic choices check immediately on the phone that made them and show
**Saving…** until the shared state catches up. Voice has a separate connection
and mute status. A dropped call releases the microphone and can be restarted
when both players are back.

The mobile action bar keeps its bottom slot, and walking input can’t also
activate a nearby interaction. The journal is available from the visit panel
and Kitty’s room. Dialogs use the space above the keyboard and can scroll to
their buttons.

### Physical phone acceptance

Use one iPhone with Safari and one Android phone with Chrome.

1. Have Nancy use **Invite Melody**. Open her private link on the second phone
   and use **Join Nancy**. Check that both screens describe where to meet.
2. Plan a picnic. Have Nancy choose Lemon tarts and confirm Melody sees them.
   At the picnic, have Melody pick Lavender, then take a call or briefly lose
   her connection. Check Nancy’s reconnect message, the separate voice status,
   and that Melody returns to Lavender with the next step available.
3. Walk past the café with the thumb control and drag across a nearby action.
   Confirm it takes a separate tap to open an activity. Try portrait and
   landscape with the browser bars shown and the keyboard open on a note field.
4. Take a photo together, save it, and add a note from each phone. Close the
   visit. Reopen the journal the next day and check the photo and both notes.

The automated visit uses independent phone profiles and advances the browser
clock for the journal check. The iPhone Safari and Android Chrome hardware
check is pending.

## Village photo album

Nancy and My Melody can make a three-photo album in the garden, at the café,
and in the plaza at sunset. One player chooses a visible setup, and the other
chooses the framing and pose. Standing on the marked spots lets the camera
show the same setup and framing to both players. The jobs swap between shoots,
and the existing shared shutter times each photograph on both screens.

A shoot can be reviewed, downloaded, or retaken. Each player can choose a
cover, title, and palette for their copy, then download the three photographs
in one PNG. Nancy can keep the album on her wall. Practice uses the same
shoots with one player, and photo drafts survive a refresh in the same browser
tab. The album uses the existing visit service and the village renderer.

## House visits and game audio

Kitty and My Melody can enter the house through the village door during a
private visit. Both can walk around the same room layout, wave, dance, chat,
and go back outside. The existing visit service carries their positions.
Melody can explore the house while Nancy’s letter, keepsakes, furnishings,
and room settings stay in Nancy’s own save.

Sound can play an original score for each area, spoken game dialogue, and
effects such as footsteps, the photo shutter, and the oven chime. Each player
chooses music, effects, and narration in Game settings. Spoken dialogue uses
the browser’s available voices.

## Private voice calls

Nancy and My Melody can call from their signed-in visit, including during walks
and house visits. One player starts the call, and the other accepts and grants
microphone permission. The call controls show who is speaking and let either
player mute or hang up. A speaking indicator lights up beside the avatar, and
the soundtrack plays more quietly during the call.

The visit service passes temporary connection instructions between the two
players. WebRTC carries the encrypted audio directly between their browsers.
No audio is recorded or stored by the game. Setup uses the existing SQLite
Worker and a public STUN server, with no voice subscription or media relay.
Networks that block direct WebRTC connections may need a different connection.

## Hide & Dash

In **Activities → Hide & Dash**, either of the two signed-in players can
offer to hide or seek, and the other accepts. The hider gets 30 seconds to
find a spot inside Kitty’s house or around the village. The seeker gets up
to two distance hints during a 75-second search. When they find each other,
the ribbon chase lasts 15 seconds. The runner rings the marked bell, and the
seeker can catch the ribbon after a two-second head start. The porch bell can
be rung from the house doorway. Rematches swap roles.

The visit service masks the hider’s location, area, and gesture from the
seeker’s snapshots and checks both players’ positions for discovery, a catch,
or a bell ring. Voice calls stay connected during each phase. A disconnect
ends the round and restores ordinary visit visibility. The mode uses the
existing Cloudflare Worker and the same village and house scenes.

## After Dark and Kitty’s Keepsake Box

**Activities → Hide & Dash After Dark** adds a village-only night variant. The
seeker aims by walking or sweeps left and right. The visit service checks the
beam angle, range and obstacles before showing the hider. The hider can plant
one decoy trail on a landmark path. After discovery, the ribbon and bell race
uses an outdoor landmark and rematches swap roles.

**Escape Room · Keepsake box** appears after both signed-in players enter
Kitty’s house. Each person visits a different piece of furniture to read the
other person’s three-symbol clue. They can say it aloud or send it from the
puzzle panel. Once they solve both locks, they stand by their respective cords
and pull within five seconds of each other. The box’s lid and moon keepsake
reveal are synchronized between the two browsers. The house remains open to
explore throughout the puzzle, and rematches change the symbol combinations.

The polish pass adds iron lanterns, warm windows, path stones, a visible
flashlight and paw prints, plus separate surface footsteps and sounds for the
locks and box. The release uses the existing Blender models, movement controls,
voice connection and Cloudflare Worker.

## Clue trail and Petal Match · November 24, 2026

The draft adds two replayable activities to the private village. In the clue
trail, each player shares a different clue, agrees on the same landmark, and
collects a ribbon after both arrive. In Petal Match, both pick secretly and
see the result together. The room keeps the active round when either player
reconnects. [Meeting plan](melody-meeting-plan.md)

## Bench tea · November 24, 2026

The private village draft adds a separate bench west of the plaza. Kitty and
My Melody take their own seats and raise their cups together after each chooses
**Ready to toast**. The Worker keeps an occupied seat and readiness through a
refresh. Shared dances and photos are available again when both players stand.
[Meeting plan and verification](melody-meeting-plan.md#bench-tea-verification--november-24-2026)

## Little Village Market · November 25, 2026

The private village draft adds a market stall for Kitty and My Melody. The pair
serves three orders, switches jobs after each customer, and earns a matching
keepsake to download. The Worker sends the order ticket only to its reader and
keeps the active round and packed parcels through a refresh. A wrong order gives
both players another try. [Meeting plan and verification](melody-meeting-plan.md#little-village-market-verification--november-25-2026)

## iPhone village canvas stability · v3.7.2

An iPhone report identified flicker during walking and scrolling. The live
v3.7.1 page reproduced repeated drawing-buffer resets using Playwright WebKit
with the iPhone 15 profile. React Three Fiber reapplied the canvas’s 1.5×
default while the village’s quality controller restored 1×, clearing the
buffer at each change. The mobile village now supplies its chosen pixel ratio
when creating the canvas and measures its size independently of page scroll.

The release regression checks for every canvas width and height write during
walking, scrolling and visits, including writes that previously reversed before
the same frame was observed. WebKit uses Linux browser emulation. Confirmation
on the user’s physical iPhone remains pending.

## Kitty’s room canvas stability

After a report of flicker in Kitty’s room, WebKit with an iPhone 15 profile
showed the published room’s Automatic detail change its drawing buffer from
1.25× to 1× during play. The room now uses a stable pixel ratio on phones, like
the village. The canvases receive their current pixel ratio from React so menu
updates cannot reapply a competing default. Short landscape viewports keep that
ratio even when the browser reports a different pointer type.

The room browser check uses a 3× phone profile and watches canvas width and
height during walking, pinching, scrolling, and opening the wardrobe. These
checks use browser emulation. A physical phone check remains pending.

## In-village private interactions · v3.7.1

Kitty and My Melody now wave, show expressions, exchange speech bubbles, and
perform their Blender dances in the existing village. The compact village
controls use one WebGL renderer. On phones, Automatic detail uses a stable
pixel ratio so a slow frame cannot resize the village drawing buffer. Paired
motion follows the existing server timestamp. Shared baking, photos, weather,
and picnic navigation remain available.

The client uses the existing Cloudflare account and visit protocol. The two
account identities, stored village, save format, gift marker, outfits, and
Nancy’s letter use their existing storage and content. The release journey
uses two independent touch-enabled Chromium clients against local Cloudflare
Workers and monitors the canvas through a visit. Physical mobile browser
acceptance remains pending.

## Free private visits · v3.6.0

The user asked on 2026-11-12 to meet without paying. The default hosting is now
Cloudflare Workers Free with one SQLite-backed Durable Object. The paid root
Render blueprint is removed and retained only as `deploy/render-paid.example.yaml`.
No paid service is provisioned. A free account owner must still deploy the Worker,
set the owner setup secret, and provide its public Workers URL before hosted
meetings can be enabled. The owner has since provided a production URL; see the connection record below.

The free Worker and optional Node server share account/session rules and the
same authoritative movement/chat/garden/picnic actions. Worker passwords use the
memory-bounded scrypt `N=32768, r=8, p=3` preset. Session hashes and socket
attachments preserve account identity through hibernation; SQLite retains logins
and private room tickets through a full runtime restart. Only one village and
two invited identities are supported. Nancy’s progress remains on her own device.

The client accepts HTTPS `workers.dev` service URLs. Movement and final stops
publish promptly, while idle traffic drops to a 15-second keepalive. Movement
updates do not write a SQLite row every animation frame. The automated account
browser journey now uses Cloudflare’s actual local runtime and real Blender
Kitty/My Melody models, including quiet-traffic and visitor-save checks.

Free plans have shared request, compute and SQL quotas; exhausted operations
fail until the quota resets. Do not claim unlimited service or buy/enable a paid
plan. The official Cloudflare docs confirm Free SQLite, hibernating WebSockets,
Free quota behavior and automatic deployment/secret prompts. See the updated
[owner setup](private-visits-setup.md).

Local verification: **277 passing checks** (99 Node game/source checks, 152
Vitest, 17 optional Node server checks and 9 actual Cloudflare runtime checks).
The Cloudflare checks force a real hibernation/eviction and verify that both
live sockets, authenticated characters and unsaved movement positions resume;
SQL room data stays unchanged for movement packets. Full runtime restart keeps
account passwords and private visit tickets. Login rate limits survive restart.
The phone-sized two-client browser journey passes against the actual free runtime,
including quiet idle traffic, movement, chat, dance, reconnect and save isolation.
The existing Node visit journey also passes garden help, shared picnic,
correction recovery, independent wardrobe and host closure. The full release gate
retains **25 suites across five groups** and includes the free runtime browser
journey. Publication evidence is recorded once complete. Physical phone/Safari
acceptance and live hosted meetings remain pending.

Published v3.6.0 from runtime/test commit
`e545b2d5c04c7951ca4100b48ad5125fb59246e8` after
[workflow 43314545144](https://github.com/hmlim123/hellokittygame/actions/runs/43314545144)
passed all **277 rule and runtime checks**, all **25 browser suites across five
groups**, and the GitHub Pages deployment using the exact tested build. This
includes the two-phone-sized browser journey against the real Cloudflare local
runtime with Kitty/My Melody, quiet idle traffic and saved-progress protection.
Play: <https://hmlim123.github.io/hellokittygame/?v=gift-20&update=free-visits-38>.

The Cloudflare deployment dry-run also succeeds using only one SQLite Durable
Object and the existing game origin. **No external Worker has been deployed by
this session:** a free Cloudflare account owner must deploy/connect it once.
Physical phone and Safari verification remains separate.

### Production connection · 2026-11-12

The owner reports the Worker deployed at
`https://hellokittygame.hmbest77.workers.dev`. The production game link is
<https://hmlim123.github.io/hellokittygame/?v=gift-20&update=free-visits-38&visits=https%3A%2F%2Fhellokittygame.hmbest77.workers.dev>. The existing, tested `visits` query-parameter setup presets this
address and remembers it locally. This connection does not require a runtime
change, another Pages build, a save reset, or any secret in the link.

Independent health verification was blocked by the managed workspace network:
the proxy refused the HTTPS tunnel with a policy 403. This is a local access
restriction, not a Worker health response. Hosted account initialization,
real two-device joining and physical phone/Safari acceptance remain unverified.
The owner should enter the setup key only in the game or Cloudflare’s secret
settings. No passwords or setup keys were requested or received.

## Private accounts and My Melody · v3.5.0

Implemented on 2026-11-12: Nancy’s fixed Hello Kitty account and her partner’s
fixed My Melody account, separate password sign-ins, creator-key initialization,
one-use partner registration invitations and authenticated private village
invitations. The server enforces each account’s host/visitor role and character;
a visit ticket or cosmetic packet cannot impersonate the other player. A new
Nancy invitation replaces her earlier village session. Sign-out, replacement
sign-in, session expiry and restart recovery are handled on the server.

The game uses the actual refined `friends/melody.blend` export from private
source commit `9ee95aa2cf92f0d6a720f5f3fe2f9cc4e4cff55e`. My Melody has distance-based
walking, gentle idle/blinks, thirteen authored gesture/expression clips and smooth
interruptions back to walking. Material/morph state is independent per avatar.
The visitor’s original local save is retained while visiting, restored on exit,
and never written over by temporary activities. Nancy’s local ownership,
letter, progress, outfits, decorations and permanent gift marker are preserved.

Local checks: **268 passing checks** (99 Node game/source rules, 152 Vitest,
17 server checks). Two independent phone-sized browser contexts cover account
setup, invited registration, Kitty/Melody rendering, chat, dance, movement,
refresh reconnect, sign-out, bad-password feedback and a subsequent visit.
Existing visit browser checks cover the shared garden, picnic, correction
recovery and host closure. The new account browser suite is part of release
shard 4; the complete release gate now contains **25 suites across five shards**.
The mobile village-menu check waits for the native dialog to become visible
after a tap; local 320px, 390px and landscape journeys pass. Full GitHub
workflow publication evidence is recorded after it completes.

Published v3.5.0 from runtime/test commit
`48cc9f26a2b97caf38edb2b506bea4372adc62b2` after
[workflow 43282556156](https://github.com/hmlim123/hellokittygame/actions/runs/43282556156)
passed all 268 rule checks, all **25 browser suites in five groups**, and the
GitHub Pages deployment using the exact tested build. The independent server
workflow also passed. Play:
<https://hmlim123.github.io/hellokittygame/?v=gift-20&update=together-37>.
This verifies client publication and tested two-client behavior; it does not
mark the separate visits service or real-device acceptance complete.

**Historical v3.5.0 setup, superseded by free hosting in v3.6.0 above.**
No Render account or service address had been
provided. The revised, reviewable blueprint prepares one Starter service and a
persistent disk for durable credentials; it has not purchased or deployed a
paid service. The owner must review the plan in Render, deploy it, connect the
service URL, and initialize the two accounts. GitHub Pages alone cannot host
live visits. Physical phone and Safari acceptance also remains outstanding.
See [the complete owner setup](private-visits-setup.md).

## Earlier adventure target journey

Enter Butterfly Glade → follow the butterflies → revive the flowers → earn a
cosmetic reward → return to Kitty's room → equip the reward → revisit the memory.

Aim for a comfortable 5–10 minute first journey. Measure this with a first-time
playthrough during Stage 2; automated test runtime does not measure playtime.
Reuse existing quests, equipment, souvenirs, and storybook pages where possible.

## Guardrails

- Preserve the three main room buttons, existing saves, and the actual Blender model.
- Prioritize completeness and polish over adding more features, as requested on 2026-11-04.
- Keep interactions gentle, with no penalties, grain, or mandatory sound.
- Keep the current React + TypeScript, React Three Fiber, Zustand, Rapier and Drei stack.
- The user authorized an assistant-written letter in v1.6.1. Keep it editable and do not fabricate shared memories or the author's name.
- Never equate phone emulation with a physical device test.

## Milestones

| Stage                           | Status                             | Scope                                                                                                                  | Acceptance                                                                                                                                           |
| ------------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Polished controls            | Delivered (browser verified)       | Keyboard/touch reliability, turning, camera, obstacles, focus loss and area transitions.                               | Quick taps are retained, holds are smooth, newer turns survive walls, and release/cancel/focus loss stop safely in desktop and phone browser checks. |
| 2. One clear next goal          | Delivered (browser verified)       | One objective, nearby actions, missing-tool explanations, gentle optional hints.                                       | A new player can find and revive the flowers using the game interface; record actual journey duration.                                               |
| 3. Satisfying discoveries       | Delivered (browser verified)       | Watering/bloom/reward feedback, optional sound, Kitty celebrations, reward-to-inventory-to-room connection.            | Each reward is understandable, granted once, wearable at home and in the adventure, and connected to a revisitable memory.                           |
| 4. Consistent visual style      | Delivered (browser verified)       | Pastel palette, lighting, rounded scenery, typography, icons, framing, and effect intensity.                           | Compare all screens in the target journey at desktop and phone sizes; maintain contrast, readable text, and a bright grain-free scene.               |
| 5. Comfortable phone play       | Delivered; physical review pending | Touch targets, menus, scrolling, loading, orientation, and device-appropriate rendering.                               | Complete the journey on the target physical phone and laptop, recording browser/device and performance; fix overlap, input, or readability issues.   |
| 6. Dependable progress/releases | Delivered; CI and browser verified | Save feedback, visible version, backup/restore, interrupted sessions, migration, and automated browser release checks. | Reopen, restore, and upgrade saves without losing rewards; failed core-journey checks prevent publication.                                           |

## Stage 1 delivery record

Baseline: `c6f30fe`, the controls update already published before this roadmap.
It removed slow step ease-out, kept rapid turn/second-tap input, restored the
previous held key, and added 48-pixel touch targets with slide steering.

This milestone additionally covers:

- A turn pressed before a wall collision resolves must still execute.
- Holding the new direction must continue; repeating the blocked direction must stop.
- Releasing a temporary turn must resume a still-held key without erasing the turn.
- Touch pointer capture must clear on blur, hidden tab, a story/modal, and unmount.
- Touch steering is owned by a focused `DirectionPad` component, separate from menus.

Verification completed on 2026-10-29:

- `npm test`: 135 passing tests (66 existing domain checks + 69 Vitest checks),
  including real Rapier movement at 20/30/60/120/144/240 simulated display FPS.
- `npm run build`: TypeScript and the production Vite build pass.
- `python tests/controls-browser.py`: rapid/overlapping taps, uppercase WASD,
  held-key restoration, wall turns, blur, real emulated touch slide/cancel,
  pointer-capture release, and story-choice interruption pass.
- `python tests/movement-browser.py`: continuous interpolated camera/body motion,
  reduced motion, wall stops, touch holds, and the garden/glade portal pass.
- `python tests/react-browser.py`: all four original adventure quests, wardrobe,
  room return, mission rewards, reload, shared rewards, and phone touch pass.
- All three browser suites report zero page errors.

Release link: <https://hmlim123.github.io/hellokittygame/adventure.html?v=stage1-14>.
The GitHub Pages workflow for this source revision is the deployment record.
The user authorized automatic continuation through Stage 6. Later milestones are
tracked below and will ship together after the final release checks.
This environment has Chromium and phone touch emulation. Safari/WebKit and
physical iPhone/Mac testing are not available here; keep them on the device
review checklist and do not claim they passed.

## Delivery routine

1. Reproduce the gap and make a focused change.
2. Run meaningful unit/physics checks and relevant browser journeys.
3. Confirm saves and the existing three-button interface remain usable.
4. Publish the tested release and confirm the GitHub Pages workflow succeeds.
5. Record evidence and the next milestone here. Report any remaining device checks.

## Stage 2 delivery record

One current goal is now visible above the adventure. It explains the next tool
and the nearby one-tap action; an optional folded hint shows the walking route.
The hint gently offers help after inactivity without opening itself. Equipped
lanterns continue to reveal later markers automatically.

Validation: 3 guide-state tests pass; the production build and a fresh UI-driven
glade → lantern trail → flowers → room souvenir → reload journey pass with zero
page errors. The automated route took 6.1 seconds; a first-time human playtime
measurement remains pending and is not inferred from that test.

## Stage 3 delivery record

Reviving the flower patch now earns a Blossom keepsake dress. A persistent,
dismissible reward card shows the dress before offering “Wear it here” or
“Try it at home”; no outfit is forced on Nancy. The actual Blender character
gets mint fabric and a cream flower detail. A little flower pot appears at home
and opens the flower storybook page. Existing watering/bloom effects, Kitty’s
reaction, and optional chime remain connected to the discovery.

The unlock is derived from the existing flower completion flag, so it is earned
once and returning players receive it too. Two reward-state tests and the fresh
journey through reward → room → outfit → memory → inventory → reload pass.

## Stage 4 delivery record

The room, adventure, wardrobe, postcard and ending now share a warm lighting rig
and exposure. UI text, buttons, focus rings, cards and scene hints use a coherent
pastel/rose palette with stronger text contrast. Foreground adventure walls fade
near Kitty so they do not hide her; their collision boundaries stay unchanged.

Desktop and phone presentation checks pass, including measured 4.5:1 contrast
for the tested goal/body/primary/settings text. Screenshots were visually reviewed.
The complete reward journey and normal/reduced-motion camera, collision, touch
and portal regressions pass. This is not a claim of a full accessibility audit.

## Stage 5 delivery record

Phone adventure framing now keeps Kitty larger and visible at map edges, including
landscape. The game card uses viewport-aware height, controls have comfortable
targets, native selects avoid small-font phone zoom, and dialog close buttons
remain reachable after scrolling. Settings offers Automatic, Battery friendly
and Sharper game detail. Automatic lowers pixel density only after sustained
slow frames and recovers slowly, with a mobile cap; reduced detail also uses
fewer discovery particles. Menu changes and rotation preserve the selected detail.

Validation: 3 adaptation/migration tests pass; browser checks pass at 320×568,
390×844 and 844×390 with touch, outfit editing, scrolled dialogs, rotation, quality
persistence and reload. Presentation, keyboard, touch, camera, collisions and
portal regressions pass. Physical iPhone/Android/Mac performance and Safari
review remain pending; browser emulation does not certify those devices.

## Stage 6 delivery record

Primary and classic save writes now report failures, support retry, and retain a
working download even when storage is blocked. Settings shows version 1.6.0, the
source build revision and last successful save time. Rehydrating another tab's
position remounts the old physics body safely; legacy saves that omit newer
chapter or preference fields preserve those fields from the modern save.

New unit checks cover primary-only and mirror-only failures, recovery without
animation-write storms, coordinate refresh, and older-save repair. Browser checks
cover blocked storage, export/retry/reload, fresh-phone restore and real cross-tab
position refresh. A production journey also caught a pre-input physics backlog
causing extra steps; each movement command now has its own elapsed-time budget.
The full Butterfly Glade chapter passes after that correction, including the
letter placeholder, ending, real postcard download and touch puzzle.

Release automation installs pinned Chromium/Python checks, starts an isolated
preview, and runs ten browser suites before artifact upload. A failed journey
blocks publication and retains diagnostics. Final local verification: all 150 automated tests and all ten browser suites
pass, with zero page errors. The GitHub Pages run repeats these checks before
deployment and is the publication authority.

## Remaining human review

- Play the first journey without prior instructions; record the actual duration
  and any confusing goal/tool wording. The 5–10 minute target is not yet validated.
- Review touch, Safari rendering, loading and performance on Nancy's physical
  phone and Mac. Automated Chromium/device emulation has passed; real hardware
  and Safari are still unverified.
- Nancy's letter is ready as an explicitly authorized assistant-written draft; the author can personalize it later.

## Release 1.6.0

Implementation is complete through Stage 6; human review items above remain
explicitly open. The final local gate passed: 150 automated tests and all ten
browser suites (controls, movement, fresh journey, presentation, devices, save
release checks, full chapter, polish, navigation, original room/quests).

Latest game: <https://hmlim123.github.io/hellokittygame/?v=production-16>.
Deployments: <https://github.com/hmlim123/hellokittygame/actions/workflows/pages.yml>.
The release is published only after that workflow succeeds.

Deployment confirmed: [Pages run 40979705374](https://github.com/hmlim123/hellokittygame/actions/runs/40979705374)
finished **Success** for source commit `d2eeb6508a0eab33199c7d9dde9c2f7e6a8810a6`.
The CI browser gate passed before publication. The deployed app reports version
1.6.0 / build d2eeb65. This documentation-only delivery record does not change the
deployed game build.

## Letter update · v1.6.1

The user explicitly requested an assistant-written letter and asked to know what
would be added. `dist/letter.js` now contains four warm paragraphs about making
this little world for Nancy, signed “With all my love, Me ♡”. No personal name or
specific shared memory was invented. The envelope still opens behind its heart
seal and can be folded and reopened. The chapter check now verifies the actual
ready letter instead of the old placeholder.

Validation for the letter update: all 150 automated checks and the complete
chapter browser journey pass, including the actual message behind the heart
seal, storybook access, ending and postcard. The letter remains editable.
Letter release: <https://hmlim123.github.io/hellokittygame/?v=letter-17>.

Follow-up verification on 2026-10-30: all ten local release browser suites pass,
with zero page errors. The initial Pages release gate failed, so publication was
blocked. The runner now retains individual suite logs and includes the failed
suite's traceback in GitHub error annotations; every existing journey remains
required. [Pages run 41082839102](https://github.com/hmlim123/hellokittygame/actions/runs/41082839102)
passed the full CI browser gate and deployed source `9276a03` successfully. The
original failure did not reproduce locally or in that release run; its cause is
unconfirmed. The published game reports v1.6.1 / build 9276a03.

Open the letter from Her room → Play together → Nancy’s letter, then break the
heart seal. It is also available through the discovered envelope's storybook page.

## Cozy expansion · v1.7.0 (published; physical review pending)

The user authorized the next six improvements on 2026-10-30. This is a separate
expansion from the completed production roadmap above.

| Improvement | Implementation / review status |
| --- | --- |
| Physical phone and Safari playtesting | Pending actual devices; [review script](phone-playtest.md) records the journey, device fields and open result. Chromium emulation is separate evidence. |
| Bake cookies with Kitty | Three cutters, three icings, up to 12 placed sprinkles, three gift recipients; no timer/penalty. Draft and one-time gift accounting persist. |
| Personal keepsake wall | Six bounded JPEG thumbnails of the real downloaded postcards, with outfit, scene, place, pose and local date/time. Framed images appear at home. PNG originals remain separate downloads. |
| More touch reactions | Dedicated captured-pointer petting without camera rotation; existing Blender high-five and a one-action equip/cuddle teddy flow; existing optional sound and reduced motion are respected. |
| Second short story | Gather mint automatically near the glade entrance → bake a cookie for Momo → set two cups and the cookie at a moonlit table. Pausing preserves progress. Ending, storybook page and home teacup reward persist. The table remembers the gifted cookie. |
| Comfortable reading | Standard/Large/Extra large persisted text; temporary clean scene view with visible touch restore, H/Escape support and movement guarded while hidden. |

The room retains three main buttons. New durable fields normalize old saves and
participate in legacy mirroring, failure handling and atomic backup/restore. No
personal memories were invented and Nancy’s letter remains unchanged. Unit and browser checks pass; device/Safari review and first-time human
duration remain explicitly pending.

The expansion checks reproduced a held-movement pause: automatic tiles reset
the input clock and discarded time on slow frames. They now share one budget
until a new press/turn, with the original pre-input backlog guard intact. Normal
and reduced-motion movement, quick taps and touch controls pass locally. The
browser movement sample uses a longer unclamped corridor after renderer warmup;
its camera alignment, no-backward-snap and no-boundary-pause assertions remain.
The backup schema check now includes `cozy`, and damaged thumbnail loading is
isolated from the room. Unit/domain verification: all 159 checks pass. The ten original local browser suites pass, and the final cozy suite passes
after thumbnail isolation, including actual backup transfer into a fresh phone
browser and a damaged-image check. These checks report zero page errors. The
full eleven-suite GitHub release gate passed before publication.

Deployment confirmed on 2026-10-30: [Pages run 41096613738](https://github.com/hmlim123/hellokittygame/actions/runs/41096613738)
finished **Success** for source `5342946`. All 159 automated checks and all
eleven CI browser suites passed before artifact upload and Pages deployment.
Release link: <https://hmlim123.github.io/hellokittygame/?v=cozy-18>. The build is
v1.7.0 / 5342946. Documentation-only commits do not change the deployed build.

Preview evidence: [cookie decorating](nancy-cookie-gift.png),
[moonlight tea party](nancy-tea-ending.png), and
[keepsake wall](nancy-keepsake-wall.png). The local website archive was refreshed
with the same version/build. Physical-device/Safari review is still pending in
[the review script](phone-playtest.md); automated emulation is not that review.

## Gift handoff · v1.7.1 (published)

The user requested easier NPC interactions, a reset for Nancy’s first visit,
and a share link. Momo, the cloud guardian and Pip now have direct model/name
interaction and a generous three-tile speaking range with a clear-line check.
Facing is automatic. Named footer actions and E support keyboard/touch play;
adjacent quest objects retain priority. Explicit conversations stay open until
closed, and phone name buttons are clamped below the scene’s tool row.

Progress is browser-local. A new visitor starts fresh without an automatic-reset
URL. The share link is <https://hmlim123.github.io/hellokittygame/?v=gift-19>.
A device with existing progress can use Settings → Keep your progress → Start
fresh → Download backup & start fresh. Reset preserves Nancy’s letter, retains
and downloads a restorable previous save, clears the merged legacy collection,
and rolls back partial failures. Unrelated storage and classic wallet/picnic
fields stay unchanged. Reopening the share link preserves Nancy’s progress.

Local checks: 164 automated tests and the real-browser NPC/reset journey pass,
including first conversations from three tiles away, persistent replies and
choices, native backup download, reset/reload, unchanged letter, a fresh phone
context, and real touch name/choice controls with zero page errors. The release
gate now includes twelve suites. Physical-device/Safari review remains pending.

The original four-quest browser journey and complete Butterfly Glade journey
also pass locally, including the guardian choices, star puzzle, unchanged letter,
ending and PNG export. CI caught a brief walking-pose observation race on its
software renderer. That check now installs its frame observer before input and
holds through a walk; foot lift and turning assertions are preserved. The
focused polish suite (tools, rig, bridge, Pip and backup transfer) passes after
that test correction. The full twelve-suite CI gate subsequently passed before publication.

Deployment confirmed on 2026-10-30: [Pages run 41138033994](https://github.com/hmlim123/hellokittygame/actions/runs/41138033994)
finished **Success** for source `593cda4eb826ae272595327123ff9684bf875289`.
All 164 automated tests and all twelve CI browser suites passed before upload
and Pages deployment. The deployed game is v1.7.1 / 593cda4; the local website
archive was refreshed with the same version/build.

Share the room: <https://hmlim123.github.io/hellokittygame/?v=gift-19>. No test
progress is included in the URL. Reset was exercised in isolated test browsers;
this environment cannot clear the user’s existing device storage remotely. A
new browser starts fresh, while a previously used device can reset through the
backed-up Settings action. Nancy’s letter stays available.

## Start from zero · v1.7.2 (published)

The user clarified that the gift must automatically begin at zero even when a
browser contains earlier testing progress. This explicitly supersedes the prior
handoff's manual-reset-only behavior. The gift-19 and gift-20 links now perform
one first-opening reset before creating/rendering the game store. The starter
Kitty and authored letter remain, but scores, rounds, completed missions, quests,
earned friends, cookies, tea-party progress and postcards start at zero. The shelf
now counts invited friends excluding the starter Kitty: 0 of 5 at the beginning.

One permanent marker is shared by both gift links, saved atomically with the
fresh save and a recoverable previous-save backup. Ordinary URLs, subsequent
openings, alias changes and future releases preserve progress. On a failed
storage transaction, the original disk data is rolled back and a fresh in-memory
session reports unsaved writes while remaining playable. Unrelated storage stays
untouched. The marker is not tied to the build revision.

Local verification covers 169 automated tests, including rich completed saves,
chapter reset, the one-time marker, ordinary-URL preservation, alias/reload
continuity and marker-write rollback. The real NPC/gift browser journey seeds a
completed old save, verifies automatic zero progress and a zero-friend counter,
then verifies play/reload without another wipe, the unchanged letter, native
manual-reset backups, and a new touch-phone context. All pass with zero page
errors. The twelve-suite CI release gate passed before publication.

Updated gift link: <https://hmlim123.github.io/hellokittygame/?v=gift-20>.
The user's original gift-19 link performs the same one-time start; gift-20 also
refreshes cached HTML from the earlier release. Physical Safari is unverified.

Deployment confirmed on 2026-10-30: [Pages run 41141339531](https://github.com/hmlim123/hellokittygame/actions/runs/41141339531)
finished **Success** for source `8627915bed75afcc792995f7effa74240d580472`.
All 169 automated tests and all twelve CI browser suites passed before upload
and Pages deployment. The deployed game is v1.7.2 / 8627915; the local website
archive uses the same version/build.

Send <https://hmlim123.github.io/hellokittygame/?v=gift-20>. Opening the updated
gift code performs the authorized one-time reset, including an already-used
browser; after that launch it saves new progress normally. The letter stays.

## Blender performances · v1.8.0 (published)

The user authorized all five Blender/game upgrades. The new editable source is
`hellokitty3D/hello_kitty_game.blend`, rebuilt by `create_game_assets.py` from the
unchanged postcard animation. The latest Hawaiian static/dance editions on
GitHub are preserved alongside it. Source commit and file SHA-256 are recorded
in `dist/assets/kitty-source.json`; Mac instructions are in
[the Blender workflow](blender-workflow.md).

| Upgrade | Implemented behavior |
| --- | --- |
| Kitty actually bakes | Recipe steps play authored Stir, Cut, Present and Bow performances. Heart/star/round cutter matches selection; her tray displays the actual icing and stamps. Optional replay; no forced wait or added main buttons. |
| NPC greetings | Actual Blender Momo waves and awake Pip wiggles her ears at hello and after dialogue closes, so the reading panel does not hide their reaction. Sleeping/waking eyes use the actual meshes. |
| Natural grips | Named paw/cup/tray sockets, baked midpoint constraint and live midpoint correction. Joined shoulders remain fixed while wrists sweep; tea ending lifts a cup. |
| Discoveries | Named Surprise, Bow and Celebrate performances respond to discoveries and quest completions; additive gaze/walking pivots keep bind translations correct. |
| Matching decorations | Blender-made rounded cushion, frame, little oven and cup at home; matching tray, bowl, spoon and three cutters in baking. Tap the oven to bake. |

Named glTF clips replace fixed frame slices, with a fallback for old imports.
The exporter excludes studio and authoring previews, removes unused timeline
buffers, and leaves its input `.blend` unchanged. Kitty remains below 2 MB;
all friends and props together remain below 600 KB. Asset URLs are versioned
for returning browsers. Reduced motion suppresses performances; the same three
room buttons, letter, existing saves and permanent gift marker remain intact.

Blender validation passes for editable clip ranges, socket parents and preview
visibility. The actual shipped GLBs pass pose/reset, shoulder connection, cup
lift, friend animation and payload checks. The new browser journey exercises
stirring, cutting, decorated tray, bow, replay, reduced motion, reload continuity,
Momo/Pip greetings and zero page errors. The thirteen-suite release gate includes
the twelve earlier controls, quest, device, save and cozy journeys. Publication
will be recorded after the final gate; physical iPhone/Mac Safari review remains
pending, and automated playthrough time is not Nancy's first-player duration.

Local verification on 2026-11-04: all **173** automated checks pass (70 domain/model
checks and 103 Vitest checks), and the complete **13-suite** browser gate passes.
After the final visibility/layout refinements, the focused presentation and
Blender-performance browser checks pass again, including greetings after reading,
static reduced motion and preserved cookie progress. TypeScript/build pass. The
letter, first-gift marker and backup implementation are unchanged from v1.7.2.
Preview evidence: [Kitty's decorated tray](nancy-blender-baking.png) and
[room with matching toys](nancy-blender-room.png). The physical review checklist
now includes these new performances. The latest release workflow cancels
superseded commits; every published build still requires the complete gate.

Reduced motion also interrupts an active gesture immediately; model and browser
checks cover the preference change without waiting for a clip to finish.

Deployment confirmed on 2026-11-04: [Pages run 41902306795](https://github.com/hmlim123/hellokittygame/actions/runs/41902306795)
finished **Success** for source `abc59617f32dbc476af89e5d88135ebe353a6085`.
All **173 automated checks** and all **thirteen CI browser suites** passed before
upload and Pages deployment. The deployed build is **v1.8.0 / abc5961**; the local
website archive has the same build. Superseded draft runs were cancelled and
were not published. Blender source is pushed at `hellokitty3D` commit
`33053dfcae2220a1904456bb5ac2908a074049c9`, preserving the newer Hawaiian files.

Share the refreshed room:
<https://hmlim123.github.io/hellokittygame/?v=gift-20&update=toys-21>.
The extra update parameter refreshes cached HTML and does not change the permanent
first-gift marker. Existing Nancy progress and her letter remain intact. Open
**Play a mission → Bake cookies with Kitty**, or tap the room oven, to see the
new performances. Original gift-19/gift-20 links continue to work. Physical
phone/Mac Safari verification remains pending in the manual review checklist.


## Cozy life · v1.9.0 (published)

The user authorized six connected updates and emphasized natural motion, with an
approximately one-hour improvement budget. All six are implemented: direct-input
baking, remembered gifts/visits, a delivery→mint→home recipe journey, earned corner
placement, selectable sunny/rainy atmosphere with optional audio, and four recipes
with story-derived unlocks. The same three main room buttons remain.

Blender source is `hello_kitty_natural.blend`: soft elbow/paw deformation on the
actual fused arms, synchronized sockets, loopable spoon contact, anticipated
cutter pressure, turning/tray placement, handover and an oven hinge. Earlier game
and Hawaiian Blender files are preserved. Source commit/hash are recorded in the
asset provenance. Input clocks ease toward a live pose rather than restarting
animations on every event; shape edits, gifts and progress continue to save.

The new real-browser journey passes circular pointer stirring, changed paw poses,
pressing, native slider preparation, one real delivered parcel, mint gathering
without bridge prerequisites, recipe/cushion unlock on returning home, Momo's
actual icing recall, persistent room/rain choices, and 320px reduced-motion touch.
All 184 automated checks pass (72 domain/model + 112 Vitest); TypeScript/build
pass. The complete release gate now contains fourteen suites. Local/CI checks are
browser emulation, not physical phone/Mac Safari testing. First-player journey
duration remains unmeasured; the five-minute story is a design target.

The delivery snapshot is separate from later cookie batches and gifts are granted
once. Old saves gain empty friend memories rather than invented gift history.
One side story can be active at a time; paused milestones are preserved. New
cozy fields normalize and transfer in existing backup/legacy mirroring flows.
Rain stays in the window, adds no grain, and sound stays opt-in. The first-gift
marker and Nancy's letter are unchanged. Publication will be recorded after the
complete gate succeeds.

Final parcel review also covers reserving a packed cookie immediately, preventing
re-gifting it from baking, and leaving a later baking batch untouched on delivery.

The fourteen browser suites now run across four isolated CI runners. An explicit
coverage check ensures every suite appears exactly once; publication waits for
the unit/build job and all four browser groups, then downloads the same immutable
build artifact. No checks are removed. The Blender performance check now uses
the new Stir control before observing the real input-driven pose.

Deployment confirmed on 2026-11-04 (client date): [Pages run 41951571618](https://github.com/hmlim123/hellokittygame/actions/runs/41951571618)
finished **Success** for source `ecef64eb9b5dcffba9a8978b0c48f0ffb6ac3eca`.
All **184 automated checks** and **14 browser suites**, across four successful
isolated groups, passed before Pages publication. The exact immutable build
artifact passed every group and was then deployed. The live game and local
website archive are **v1.9.0 / ecef64e**. Natural Blender source is pushed at
`d99bb326edf69c9c9d38132f0b34e010369edbf4`; original editions remain intact.

Share: <https://hmlim123.github.io/hellokittygame/?v=gift-20&update=cozy-22>.
Choose **Play a mission → A little cookie delivery**, or open baking to use the
spoon, cutter and oven slider. **Your cozy corner** contains earned placement
and rain choices; the folded recipe book is inside baking. The refreshed URL
keeps the permanent gift-start marker, Nancy's letter, and her earned progress.
The implementation/local checks fit the requested approximately one-hour work
window; final remote publication completed just after it. Physical Safari/phone
review and first-time human journey timing remain pending.

## Completeness polish · v1.9.1 (2026-11-04)

Nancy's creator asked to prioritize completion and polish over more features.
This pass stays within baking and the existing cookie-delivery journey:

- Preserve the kitchen worktop across steps; keep held trays level, retain the
  Blender-authored prop scale, and fit the real tray inside a real oven cavity.
- Align the authored turn/reach with the oven. Deposit the tray, withdraw empty
  paws, and close the door using the rendered motion phase. Keyboard End travels
  through the motion; step completion waits for the visible pose.
- Correct Blender SCENE frame-time trimming (frame 1 is 1/fps) and close the spoon
  contact loop before Cut starts. Keep input poses in control of the animation;
  repeated clicks cannot replace an in-progress completion callback. Replays
  return to the ready pose.
- Resume a pending home arrival from the room URL or Continue delivery exactly
  once. Pip remembers the actual mint visit. Do not change earned progress,
  letter text, gift launch marker, or the three room buttons.

Verified release: **v1.9.1**, tested source
`21a5812209ba43765fa2e2259caf500889889900`, Blender source
`c6c3410317504d780919068c8a4a84d0c5d85a25`. All **187 automated checks**
(74 Node/model/domain + 113 Vitest) and all **14 browser suites** passed.
[Pages run 41958463856](https://github.com/hmlim123/hellokittygame/actions/runs/41958463856)
completed successfully, including all four browser groups and deployment of the
same tested artifact. Published link:
<https://hmlim123.github.io/hellokittygame/?v=gift-20&update=polish-23>.

Local real-input checks covered stirring/cancellation, press, keyboard End,
packed-cookie delivery, mint, direct room-URL arrival, reward persistence,
320px touch/reduced motion, replays, and both friend greetings. The measured
tray tilt remained zero during the oven pose, and the baked reach is checked
against the oven position. Updated review: `docs/nancy-blender-baking.png`.

An earlier candidate hit a hosted controls-check timeout that did not reproduce
in the local full controls playthrough. The release gate blocked publication.
Browser runners now use Ubuntu 24.04 and the installed Playwright-pinned browser;
failure reports retain the calling test location and control-state diagnostics.
The final full gate, including rapid turns, touch recovery and cancellation,
passed in that environment. No check or release dependency was removed.

Physical phone and Safari verification remains pending. The actual device
checklist and Mac Blender workflow are updated in `docs/phone-playtest.md` and
`docs/blender-workflow.md`. Preserve this boundary in future completion claims.

## Five complete Blender plush editions · v2.0.0 (2026-11-05)

User requested all five reference-inspired Blender models first, then game
integration with dances and expressions. Created Strawberry Cloud, Moonlight
Witch, Baby Blossom, Rose Kitten and Silver Bunny as separate self-contained
`.blend` projects, retaining the natural edition and all earlier source files.
Packed fabric normals, real short curled fibers, fused paw deformation, costume
meshes, distinct soft dances, wink and two-eye happy expressions are editable.
Render paths are relative for use on Mac; no external texture/cache is needed.

Game integration stays in Inventory → Clothes → Kitty’s plush collection. It
keeps the three room buttons, existing clothes/items, letter, gift marker and
progress. The optional shared equipment field is whitelisted and backed up;
postcards retain the actual style. Models load lazily once per selection and are
shared between scenes. Failed/interrupted requests keep the current Kitty.
Body normalization preserves baking contact; tall accessories fit preview/photo
cameras. Covered 3D room rendering pauses, fine strands use matte materials,
small/distant or Battery friendly characters omit fine pile, and picking targets
the stuffed surface. Gesture timing no longer loses most elapsed time at low FPS.

Verified **v2.0.0**, tested game source
`ad57da8e99ee6c09f950ebb90a58a335b3e52697`, Blender source
`9dad10b164565def0ac08f1747c13a64e12307f0`. All **196 automated checks** (79 Node/model/domain +
117 Vitest) and **16 browser suites** passed. All four browser groups and the
Pages deployment succeeded in
[run 42082839427](https://github.com/hmlim123/hellokittygame/actions/runs/42082839427).
The published site uses the exact artifact that passed the gate:
<https://hmlim123.github.io/hellokittygame/?v=gift-20&update=plush-24>.

Real-input browser checks covered all five models, distinct dances, wink/happy
restoration, one lazy model request per selection, complete tall-accessory
framing, shared outfits, room/adventure/baking, walking/reload, postcard style,
320px touch, reduced motion and return to Original Kitty. Failure/retry and late
response cancellation passed; the classic fallback loads and retains the chosen
edition. The existing connected cozy-life journey also passed locally.

The five portable `.blend` files were packaged together with portraits and a
source manifest, and every file checksum in the bundle was verified. Updating
render paths to relative paths left all five exported model binaries identical.
Review images: `docs/nancy-plush-*.png`. The original source projects, current
progress, letter and gift-start marker remain intact.

Physical phone/Safari review remains pending; Chromium phone emulation is not
physical-device certification. Use `docs/phone-playtest.md` for that remaining
review. No new main button or additional mission was added in this release.

## Natural plush surface correction · v2.0.1

The exposed white curls around the chin read as facial hair in actual play.
Replace the free curled pile with a packed seamless 512px fleece normal and
subtle continuous nap relief, retaining the editable stuffed meshes. Fit the
hood opening to the head, use short embroidered cheek whiskers, and remove the
kitten hood’s overlapping ear caps. Preserve all five source
projects, distinct dances, fused paw deformation, expressions and 13 clips.

No new features or reset. Keep shared clothes, items, quests, postcards, the
letter and the permanent gift-start marker. Version gallery images as well as
model URLs so the old portraits do not linger in cache.

Acceptance: visually inspect Blender portraits and actual browser previews;
verify no exposed curl geometry, the packed fabric texture and all original
motion/prop contact assertions. Run the automated checks and all release browser
journeys before publication. Physical phone and Safari review remain pending.

Local verification: all 196 automated checks passed (79 Node/model/domain and
117 Vitest). All five actual browser models danced, winked, restored happy eyes
and kept shared clothes; adventure walking/reload, postcards, baking, 320px touch
and reduced motion passed. Failure/retry, late-response cancellation and the
classic fallback passed. Source portraits and actual game previews were reviewed, including a side-by-side
comparison against the previous in-game model. The existing full cozy-life
baking/delivery journey also passed locally, with zero page errors.
Model payloads are now 2.95–3.28 MB, with no exposed pile meshes.

Blender source: `9f73b7f1450535d5b7abe42a3ae3336366eebd6c`.
Game candidate: `a3f564e22969063add8262c0f12e074e13499b6e`.
The corrected five-project download was verified against every source checksum.
Published after all **196 automated checks** and **16 browser suites** passed.
All four browser groups and the Pages deployment succeeded in
[run 42096173464](https://github.com/hmlim123/hellokittygame/actions/runs/42096173464).
The deployed site uses the exact artifact that passed that gate:
<https://hmlim123.github.io/hellokittygame/?v=gift-20&update=soft-plush-25>.
The local downloadable website also contains the corrected models and the tested
game revision. The five portable Blender projects and their portraits are bundled
with a source manifest, and every bundled source checksum was verified.
No reset marker, quest, saved outfit or personal letter changed. Physical phone
and Safari verification remain pending.

## Silver Bunny ear correction · v2.0.2 (published)

The creator identified unnatural ears after the fleece correction. The previous
ears were identical upright ellipsoids with separate thick metallic inserts.
Silver Bunny now has broad buried bases, gentle outward curvature, slightly
different forward-bending tips and thin satin lining that follows the actual
outer surface. A clean oval head and fitted hood remove the leftover cat-ear
bumps. Existing controls have small independent settling beats and return to rest.

Blender source: `d4e0fd92bc53ddce87015a45032872fd4da93798`.
The other four projects are unchanged. All 13 clips and paw sockets remain;
there is no progress reset, UI feature, quest or letter change. Model and gallery
URLs use the new release version, including the classic fallback model URL.

All **197 automated checks** passed (80 Node/model/domain and 117 Vitest).
The added actual-model check measures root containment, lining-to-surface
distance, fabric material response, independent settling, attachment during
dancing and restoration to rest. The exporter retains the fitted ear/head
topology so reduction cannot separate these surfaces.

Front, profile, rear and dance Blender renders were visually inspected. The
existing full plush browser check now also captures actual side/back rotation
of Silver Bunny. All 197 automated checks and all 16 browser suites passed
before publication. Physical phone and Mac/Safari review remain pending.

Local actual-input browser verification also passed all five editions’ dance,
wink and happy restoration, shared clothes, adventure walking/reload, postcards,
and tall-accessory baking. Silver Bunny was visually reviewed in front/profile/
rear game views and a 320px touch/reduced-motion preview. Failed-download retry,
late selection cancellation and the classic fallback passed with no page errors.

Game candidate: `2e482f4ac2b7352900445724c7babe0c63a8eeae`.
Release gate: [run 42099187591](https://github.com/hmlim123/hellokittygame/actions/runs/42099187591).
The corrected source bundle was verified against all five project checksums;
the website archive contains the actual corrected model and source manifest.
Review images: `docs/nancy-silver-bunny-*.png` and
`docs/silver-bunny-blender-*.png`. No physical-device result is inferred from
these browser checks.

Publication verified: all four browser groups and the Pages deployment succeeded
in run **42099187591** for the game candidate above. The same immutable tested
artifact was deployed. The deployment job’s fresh step results were checked after
the summary page initially cached an unfinished deployment.

Published: <https://hmlim123.github.io/hellokittygame/?v=gift-20&update=silver-bunny-26>.
Both the individual Silver Bunny Blender project and the five-project bundle
contain the corrected ears; the website archive matches the tested game revision.
Nancy’s progress, letter and permanent gift-start marker remain unchanged.

## Smooth collection and rounded rabbit ears · v2.0.3 (published)

The creator requested smoother textures on all five and identified another
unwanted shape near Silver Bunny’s ears. Remove fleece normals/bump textures
and tiny surface relief, use a smooth matte finish and soften the silver bow
response. Retain each edition’s palette, all 13 clips, morphs and paw sockets.

Silver Bunny now uses explicit round ear caps, oval flush lining and a single
clean oval head. The duplicate hood shell near the ear bases is removed.
Ear roots and independent settling use the same existing head controls.
The original game character, three room buttons, letter, progress and gift-start
marker remain. Physical phone/Mac Safari review remains pending.

Verify all five source portraits and game previews, smooth-material export,
round rabbit tips, no extra hood rim, all expressions/dances, baking contact,
phone framing and save compatibility before the full browser release gate.

Source revision: `62b3195f3d759a380c1c5fb3932d29b90958b91d`.
Game candidate: `7876eb455f54fae78fde9f8853c49121348d46ef`.
All **197 automated checks** passed (80 Node/model/domain and 117 Vitest).
The model gate now asserts smooth matte material export and the absence of
fleece normal textures, alongside every existing dance/expression/prop-contact
check. Rabbit fitting checks assert rounded-cap revision and no extra hood shell.

All five Blender portraits were visually reviewed after restoring the original
smooth sculpt surfaces. Rabbit profile, rear and dance renders were reviewed
with the new round caps and one head surface. Portable Blender archives were
verified against all five source checksums. Full release gate:
[run 42119305391](https://github.com/hmlim123/hellokittygame/actions/runs/42119305391).
All 197 automated checks and all 16 browser suites passed; all four browser
groups and Pages deployment succeeded before publication.

Local browser verification passed all five real model selections, distinct
dances, wink/happy restoration, shared outfits, postcard capture/metadata,
room/adventure walking and reload, tall-accessory baking, and 320px touch with
reduced motion. Silver Bunny’s front/profile/rear game views and phone preview
were visually inspected with rounded tips and no extra shell. Failure/retry,
late-response cancellation and the classic fallback also passed with zero
page errors. Updated review images replace the previous textured versions.
The website archive was checked against each actual smooth model and source
manifest. Physical-device review is still pending.

Publication verified in run **42119305391** for candidate
`7876eb455f54fae78fde9f8853c49121348d46ef`. The exact immutable tested artifact
was deployed. Published game:
<https://hmlim123.github.io/hellokittygame/?v=gift-20&update=smooth-collection-27>.
The five-project smooth Blender bundle and website archive contain the updated
models; source checksums and the smooth surface metadata were verified.
Nancy’s progress, letter and permanent first-gift marker remain unchanged.
Physical phone and Mac/Safari review remain pending.

## New shelf collection and five friendship stories · v2.1.0 (published)

The creator requested replacing the “0 of 5 friends invited” shelf with the new
characters, then requested more stories and selected a mix of playable stories
and illustrated tales. Stable IDs 1–5 now map to Strawberry Cloud, Moonlight
Witch, Baby Blossom, Rose Kitten and Silver Bunny; ID 0 is Original Kitty.
Existing invitations, selected slots and progress are retained.

The actual Blender sources are baked into lightweight, static shelf figurines
with their source hashes embedded. They have no animation rigs and retain each
character’s palette and costume. The main selected friend and arrival use the
full animated model. Shelf selection preloads the requested model before
committing, cancels stale responses, preserves outfits/items and rejects locked
characters. Miniatures preload invisibly during arrival; the ending scale
matches the shelf. The classic fallback shares the collection and offers a
progress-preserving link to the friendship stories.

Each friend has a three-part playable kindness story and an illustrated saved
page. Direct 3D object taps and equivalent picture buttons support pointer,
touch and keyboard; sequence hints have no penalty and there is no timer.
Progress resumes after pausing/reloading. Finishing invites the matching friend
once and saves a storybook page. Already invited friends gain the story without
a duplicate reward; completed stories support full rereading. Partial/completed
stories are normalized in cozy progress and included in backups. An older
classic cozy mirror that omits the field cannot erase the new primary progress.

All **206 automated checks** pass (83 Node/model/domain and 123 Vitest), including
source provenance/payload bounds for all six miniature models, exact one-time
invitations in any story order, locked choices, harmless wrong/duplicate actions,
partial/reload/backup continuity, older-save compatibility and arrival scale.
A real browser playthrough completed all five stories, selected every invited
edition, returned to Original Kitty, read the illustrated/full story, reloaded
all completed progress and used the 320px touch layout without page errors.
The first ribbon was collected with a real 3D scene click. Existing fallback
load/retry/cancellation checks also passed.

The browser release gate now covers **17 suites** across the existing four
isolated groups; coverage asserts every suite appears exactly once and deploy
still depends on all groups passing the exact immutable build artifact.
Nancy’s letter, permanent gift-start marker and three-button room stay intact.
Physical phone/Mac Safari review remains pending. Publication verified below.

Release candidate: `afe0e6c2a0063dabfbf70a5502fb9d918cd62fab` (v2.1.0).
[Pages run 42129207730](https://github.com/hmlim123/hellokittygame/actions/runs/42129207730)
is the full 17-suite release authority. Push initially failed with the server’s
`fatal error in commit_refs`; a full non-thin Git pack succeeded. For the final
record push, use `git -c pack.window=0 push --no-thin origin master` if needed.

The delayed-model browser check now waits for its interception callback before
asserting the held request, removing a harness event-order race. The actual
retry, leave-before-load cancellation and classic fallback assertions remain
and pass. The local connected regression also passed the original tea, petting,
phone reading/keepsake backup and cookie-delivery journeys with zero page errors.

Publication verified: all **206 automated checks** and **17 browser suites**
passed for `afe0e6c2a0063dabfbf70a5502fb9d918cd62fab`. All four browser groups
and the Pages deployment succeeded in run **42129207730**, deploying the exact
immutable artifact that passed the full release gate.

Published: <https://hmlim123.github.io/hellokittygame/?v=gift-20&update=shelf-stories-28>.
Open **Your little shelf → Meet your new friends**, or **Play a mission → Five
little friendship stories**. The local connected suite also passed the tea,
full cookie-delivery and all five friendship stories, including direct scene
taps, original invitation preservation, full rereading, reload, phone touch and
zero page errors. The downloadable website bundle contains the exact candidate
revision and all six lightweight Blender shelf models.

Review: `docs/nancy-friend-shelf.png`, `docs/nancy-friend-story.png`,
`docs/nancy-friend-story-phone.png`. Nancy’s existing invitations, letter,
wardrobe, adventure progress and gift marker remain. Physical phone/Mac Safari
verification remains pending.

### Expressions and relaxed empty paws — v2.2.0

All six actual Blender sources now contain five new mouthless facial clips:
sleepy, surprised, happy squint, bashful and curious. Real eye shape keys,
small authored head movements and a surface-projected blush supply the looks.
The existing thirteen clips and baking sockets remain; an extra relaxed-paw
showcase brings each library to nineteen clips. The fused arm meshes carry an
EmptyRest shape anchored at the shoulder. Sources open at frame 1105 with
lowered empty paws; the optional bouquet is hidden. Silver Bunny's rounded
ears and the smooth matte materials are retained.

The game blends the empty-paw shape after animation mixing, and uses the
established grip during a hand performance, equipped item or baking attachment.
Faces work with either pose. More little expressions is a folded secondary
control in Play together and Inventory, with matching static photo poses.
Intermediate friendship-story moments use the appropriate new face. Reduced
motion presents a brief static face and returns to normal. No fourth main
room button was added.

Fresh saves start with empty paws. The previous automatic bouquet is cleared
once using a separate cosmetic migration marker; other items remain. Flowers
chosen afterward survive reload and future openings. The permanent gift-start
marker, letter, earned invitations, wardrobe and adventure/story progress are
retained. Classic room/adventure share the migration. The exporter retains
static bind channels with two endpoints instead of repeated frame samples,
keeping the six lazy models within their existing size budgets (Original's
expanded 19-clip budget is 3.2MB; the five editions remain below 4MB each).

Blender source commit: `4e18999` in the private hellokitty3D repository.
All six full game models and shelf miniatures are exported from the updated
source files, with hashes recorded. The downloadable Blender bundle includes
Original Kitty and all five editions. Verification and publication follow.

Local verification: all **210 automated checks** pass (87 Node/model/domain,
123 Vitest). The new real-browser suite exercised five faces on all six models,
restoration/interruptions, held-flower posture, selection/reload, empty-paw
return, a saved bashful postcard, 320px touch and static reduced motion with
zero page errors. Source portraits and browser captures were visually reviewed,
including Silver Bunny's ears and the lowered paws. The full release gate now
covers **18 suites** across the same four isolated groups. Physical phone and
Mac Safari remain unverified. Publication is pending the full release gate.

The local regression also passed actual baking/contact/replay and both NPC
greetings, failed/retried/cancelled cosmetic downloads, classic fallback,
all five complete friendship stories, six shelf selections, storybook rereading,
reload and the phone touch layout. Review found that Three's raycaster includes
hidden meshes: the optional bouquet now skips raycasts while hidden, so empty
paws leave no invisible flower target. Selected flowers remain touchable.
The six-model test verifies both states; all 210 automated checks still pass.

The full release gate for `44bd1dc` stopped publication after the existing
slow-frame steering check caught one extra held step. Physics catch-up was
sampling the wall clock on every substep, allowing its own processing time to
increase the input budget. InputClock now samples once per render frame before
Rapier and shares that fixed budget across the batch. Continuous walking keeps
its clock across tiles. The loading indicator also waits for the first scene
draw/material upload before enabling input, including demand-rendered wardrobe
changes. The existing slow-frame browser assertion is retained; it now logs the
press duration for diagnosis. A new timing boundary test brings the automated
checks to **211** (87 Node/model/domain and 124 Vitest), all passing.

Cached teddy, strawberry, letter and adventure-tool groups also skip raycasts
when hidden, so switching back to empty paws leaves no invisible prop target.
Actual-ray tests verify visible props are interactive and hidden props are not.

The next full gate found a Drei HTML lifecycle problem during scene replacement:
`play-polish-browser.py` reported a React DOM removeChild error after restore,
and `cozy-life-browser.py` could lose Momo's label after returning to the village.
Both were reproduced locally. SceneHtml now gives every label a stable, owned
portal host instead of mounting foreign React roots into the Canvas-owned DOM.
Detaching the host leaves its children attached until Drei disposes them;
changing the event target no longer rebuilds a root in a reused label element.
Buttons/links remain interactive and noninteractive labels pass pointer input
through. The restore test retains browser error stacks for future diagnosis.

The exact failing restore/phone-transfer journey now passes with zero errors.
The complete baking/parcel/Momo/Pip/recipe/room-weather journey and its 320px
reduced-motion controls also pass, including the previously missing Momo label.
No browser assertion was removed or weakened. Publication remains gated on all
18 suites for the final code revision.

Publication verified: **v2.2.0**, candidate `e142c6e6236d5ce1b779eb7f70788b7ce2087af3`.
All **211 automated checks** and **18 browser suites** passed. All four browser
groups and the Pages deployment succeeded in
[run 42137281296](https://github.com/hmlim123/hellokittygame/actions/runs/42137281296),
publishing the exact immutable artifact that passed the release gate.

Published: <https://hmlim123.github.io/hellokittygame/?v=gift-20&update=expressions-29>.
All six characters start with relaxed empty paws; flowers remain optional.
Use Play together → More little expressions or the folded Inventory control.
The photo corner includes all five new faces. All six Blender projects open
at frame 1105 with their lowered-paw pose; source commit `4e18999`.
The verified six-project bundle is `/workspace/hello-kitty-expressions-blenders.zip`;
the website bundle contains candidate `e142c6e6236d5ce1b779eb7f70788b7ce2087af3`.

Local final regression also passed the full tea/souvenir/storybook/postcard loop,
rendered keepsake frame, petting/teddy/high-five, large reading, 320px touch,
clean-view restoration and cross-device tea/keepsake backup with zero page errors.
The older gift-20 save upgrade preserves invitations, outfit, edition, charms,
story progress and the permanent gift marker after clearing the automatic
bouquet once. Nancy’s letter remains unchanged. Physical phone/Mac Safari
review remains pending; browser emulation is not physical-device verification.

Review images: `docs/nancy-expression-cloud.png`,
`docs/nancy-expression-postcard.png`.

### Corrected resting arm silhouette — v2.2.1

The previous EmptyRest only rotated the old bouquet-holding arm. Review from
front and profile confirmed that the paws still curled inward. The corrected
shape resculpts the arm as a smooth, rounded oval beside the skirt, closer to
the body in profile. The complete surface is reshaped while the shoulder
controller stays fixed and the upper arm overlaps its actual sleeve. Keeping
a large patch of the old surface produced a crease and was rejected in review.
Shoulder connectivity is now checked against the actual sleeve volume and
fixed controller, rather than assuming a particular vertex stays unchanged.
Original Basis/grip meshes, contact keys, sockets, all nineteen clips and the
six editions’ costumes/rounded rabbit ears remain.

Runtime pose selection also keeps empty paws down during head pats, tilts,
kisses, bows, head-only surprises, dances and celebrations. A wave uses the
authored waving paw while the other paw rests at the side. Held props and
baking retain their established contact poses. Photo Still/Wink resolves the
complete rest/held pose after switching, rather than freezing an intermediate
blend. No item default, gift marker, story progress or letter is reset.

Verification includes actual palm coordinates in each of the six exported
models: the old curl remained near x ±0.318 and front z 0.321 in game units.
The acceptance check requires the empty palms to sit beside the skirt at
|x| > 0.46 and back from the chest at z < 0.26, below y 0.66. It also checks
real shoulder/sleeve overlap and independent paw selection during a wave.
Front/profile renders and real-browser rotation captures supplement these
geometric checks. Full verification and publication are pending below.

All **212 automated checks** pass (88 Node/model/domain, 124 Vitest).
The corrected palms sit at approximately x ±0.510, y 0.603, front z 0.193
in game units (exact measurements are checked per edition). Both shoulder
controllers retain their original bind positions, and the rounded upper-arm
surfaces overlap the actual sleeves. Existing baking/prop contacts and all
19 clips pass. Blender source commit: `8f56330` in the private repository.
The six-project download includes the new sculpt and its reproducible script.

Publication verified: **v2.2.1**, candidate `85806115ca355716144c159273e4429604de104d`.
All **212 automated checks** and **18 browser suites** passed. All four browser
groups and the Pages deployment succeeded in
[run 42271529748](https://github.com/hmlim123/hellokittygame/actions/runs/42271529748),
publishing the exact immutable artifact that passed the complete release gate.

Published: <https://hmlim123.github.io/hellokittygame/?v=gift-20&update=natural-paws-30>.
All six characters were captured and reviewed from front and profile in the
real browser; Blender front/profile/three-quarter renders were reviewed too.
The new mesh has smooth rounded side arms, without the previous inward curl
or the crease seen in a rejected shoulder-pinning prototype. The browser checks
verify that the unoccupied paw remains down during a wave. Photo Wave → Still
and Wave → Wink resolve the complete resting pose. Optional flowers retain
their grip and survive reload. 320px touch/reduced motion and all five expressions
pass with zero page errors. Local baking/contact, tray, replay and both NPC
greetings passed again after the correction. Nancy’s progress and letter remain.
Physical phone/Mac Safari testing remains pending.

Blender source: `8f563301af67f2b652d49b6ae93c7eb6bee1acd1`.
Verified six-project archive: `/workspace/hello-kitty-natural-paws-blenders.zip`.
The website archive contains the tested candidate `85806115ca355716144c159273e4429604de104d`.
Review: `docs/kitty-natural-paws-front.png`, `docs/kitty-natural-paws-side.png`,
`docs/kitty-natural-paws-game-front.png`, `docs/kitty-natural-paws-game-side.png`.


### Bigger happy dance — v2.3.0

User request: replace the tiny dance with a visibly happy full performance.
Original Kitty and all five editions now have a six-second authored Blender
dance with eight step touches, alternating raised paws, two hops, happy eyes
and a cheer/bow finish. The matching occupied-paw take retains grip and all
footwork. Equipment changes preserve the beat; walking and other interactions
can interrupt. Reduced motion uses a still happy face. Existing rest shapes,
baking contacts, rounded bunny ears, progress and Nancy’s letter remain.

Source: `1595fd5` in hellokitty3D. Release verification is recorded below after
completion; physical phone/Mac Safari review remains pending.

Local verification: all **217 automated checks** pass (93 Node/model/domain,
124 Vitest). The new real-browser suite passes the full empty-paw and
occupied-paw dances, happy eyes, settled rest, item persistence after reload,
320px touch and static reduced motion, with no page errors. Model checks sample
all six routines at 60 Hz: broad paw rotation, lateral steps, both-foot hops,
actual mesh floor clearance and planted-foot stability. Grip and phase survive
equipment changes; waving interrupts cleanly. A rendered six-second browser
preview and step/cheer stills were reviewed. Publication gate is pending.

Review: `docs/kitty-happy-dance-step.png`, `docs/kitty-happy-dance-cheer.png`.
Six editable projects: `/workspace/hello-kitty-happy-dance-blenders.zip`.
Preview: `/workspace/hello-kitty-happy-dance-preview.mp4`.


All 217 automated checks and all 19 browser suites passed in run 42318797679.
The Pages deployment then exceeded its ten-minute job timeout; the run is
Cancelled, so publication is not yet verified. A guarded publication retry
checks the original source SHA, successful build and all four successful browser
jobs, then downloads that run’s exact unexpired tested-site artifact. It verifies
the embedded release commit before uploading; it does not rebuild or skip tests.
The recovery gives the publishing service twenty minutes within a 25-minute job.
The temporary push trigger is removed after this recovery completes.


Publication verified: **v2.3.0**, candidate `7e08a5a75988a928e1a9f58810059d27cb67b8a6`.
All **217 automated checks** and **19 browser suites** passed in
[run 42318797679](https://github.com/hmlim123/hellokittygame/actions/runs/42318797679).
The original ten-minute Pages job timed out after testing. The guarded recovery
verified all five successful build/browser jobs, source revision and immutable
artifact, then successfully published that exact tested artifact in
[run 42321499294](https://github.com/hmlim123/hellokittygame/actions/runs/42321499294).
Its source/artifact guards and Pages deployment steps all succeeded. No rebuild
or skipped test gate was used. The temporary push trigger and pinned fallback
inputs have been removed; future recovery requires an explicit workflow dispatch.
The guard was also checked locally against a valid run and eight rejection cases,
including failed/additional checks, missing jobs, wrong source and expired assets.

Published: <https://hmlim123.github.io/hellokittygame/?v=gift-20&update=happy-dance-31>.
Tap Happy dance. All six real Blender projects contain the six-second routine
and occupied-paw take. Local baking/contact, tray, replay and both NPC greeting
checks passed again with no page errors. Source archive checksums match private
Blender source `1595fd5`; the website archive contains candidate `7e08a5a`.
Nancy’s progress and letter remain. Physical phone/Mac Safari review is pending.


## Cozy village delivery · v3.0.0 · 2026-11-09

Replaces the primary adventure with an open village: Nancy’s home, plaza,
Momo’s café, Pip’s garden and a picnic table. The three room buttons are Wave,
Happy dance and Visit the village. Earlier stories remain folded under Little
activities and are directly accessible at `stories.html`; their progress is
preserved. Tap-to-walk routes around scenery, the thumb control supports
continuous diagonal touch steering, and camera following has a fixed direction.
NPC taps walk into conversation range. Menu, focus loss and touch release stop
movement. No maze, arch requirement or mandatory quest checklist.

A complete village day supports greeting Momo, baking and wrapping a cookie,
carrying the real Blender parcel, handing it to a friend once, watering three
beds and placing earned keepsakes in the actual room. Recipes unlock from these
new activities. The old room decorator and new placements share unlocks and
move a single decoration rather than duplicating it. Backup/reload includes
village progress without clearing earlier saves, outfits or Nancy’s letter.
The six existing Blender editions and source-authored motions are reused;
this milestone does not claim new Blender source authoring.

Private two-player visits include real remote Blender avatars, appearance and
movement, wave/dance, plain-text chat, shared garden watering and a three-part
picnic. Separate private role tickets, host closure, explicit guest departure,
reconnection, movement/proximity validation and atomic checkpoint restoration
are implemented. Visitor actions cannot overwrite the host’s home or letter.
The shared village exterior is online; room interiors remain personal.

Render infrastructure and account-owner instructions are ready in
[private visits setup](private-visits-setup.md). No Render service address or
account connection has been supplied, so publicly hosted online visits remain
unconfigured. Single-player village play is independent of that setup.

Verification: 93 domain checks, 137 app checks and 11 server checks pass locally.
The fresh browser journey passes greeting, café baking, wrapping/carrying, a
one-time gift, all three flower beds, recipe unlocks, placement in the actual
room, reload and preservation of earlier stories. Real touch events pass at
320×568, 390×844 and 844×390, including diagonal steering, release/focus stops,
menus and overflow checks. Review images: [phone](nancy-village-phone.png),
[garden](nancy-village-garden.png), [home](nancy-village-room.png).
Two independent browser contexts pass invitations, separate avatars and outfits,
walking, plain-text chat, source-authored waving, shared garden watering, a shared
picnic with separate places, refresh/reconnection and host closure without page
errors. [Private picnic review](nancy-village-private-picnic.png). A corrected
position now recalculates a tapped walking route rather than silently cancelling
it; the release browser check forces a rejected packet to verify that recovery.
Publication evidence follows the final release checks. Physical phone and Mac Safari acceptance remains pending; Chromium touch
emulation does not establish physical-device performance or Safari compatibility.


### Visit movement correction

A slow-renderer/two-player check exposed repeated position corrections while
turning around Pip. A movement packet may span a corner; validating only its
straight chord incorrectly rejected a real, navigable walk. The server now
accepts a bounded reachable route and charges its full path length against the
same distance budget. A regression uses the exact recorded positions, verifies
that the real corner is accepted and charged, and still rejects a shortcut
whose detour exceeds the budget. The client retains its tapped destination when
settling a correction. Current rule/app/server total: 241 checks.


### Verified village publication

Release candidate `0b65aba` was published by [Pages run 42726364405](https://github.com/hmlim123/hellokittygame/actions/runs/42726364405). The build passes all 241 rule/app/server checks, all 21 browser suites across five independent groups, and the Pages deployment step. Publication uses the exact tested artifact. Dedicated backend checks pass at `df3b2d4`, the unchanged server code in this release.

The local clean-install check passes the same 241 checks. A fresh village day and actual touch events at three viewport sizes pass; two independent browser sessions pass shared watering, picnic contributions, a deliberately rejected movement packet followed by route recovery, refresh/reconnection and host closure. Earlier NPC/reset, hands-on baking/delivery/decorating and full Moonflower room-to-story playthroughs pass without page errors. The main village button retains the readable accent style; desktop/phone contrast, narrow and landscape device layouts, and actual Blender baking/NPC performances pass.

Play/share: <https://hmlim123.github.io/hellokittygame/?v=gift-20&update=village-32>. The website archive embeds the release candidate SHA, not this documentation commit. Blender source remains `1595fd5`; no source projects are changed by the village integration.

Online visits still require the account owner to deploy Render and connect the service address; a local two-client test does not establish a live hosted service. Physical phone and Mac Safari verification remains pending.

Current room phone review: [readable village action](nancy-village-readable-phone.png).


## Whole-home redesign · v3.1.0 · 2026-11-10

The user likes the current home’s art but finds the view too zoomed in and wants
an Animal Crossing-inspired interior. Keep the original pastel furniture and
Blender Kitty, and present a whole, original cutaway home with an elevated camera.
The room now has a clear reading corner, baking station, tea/keepsake area, front
mat and short steps back to the village. The camera fits the actual open walls,
floor and tallest character accessories at each viewport size. Drag/orbit and
scroll/pinch zoom stay available; Reset view returns to the whole home. Existing
bow/heart/berry games receive a closer view for legible touch targets.

The Blender oven and front mat open the existing baking and village flows.
Saved decoration spot IDs remain the same; their meshes now rest on the real
windowsill, floor beside the chair and tabletop. Default cushions/flowers are
raised onto their supporting surfaces. Compact home greetings can be dismissed;
close buttons receive pointer events and a 44px target. Furniture navigation is
inactive during a mission, clean view, petting, arrival or another open panel.
The existing three main room buttons, poses, letter and progress stay intact.

Local acceptance: all 241 rule/app/server checks pass. The new home browser
journey passes at 1100×1060, 320×568, 390×844 and 844×390: visible floor framing,
Kitty scale, scroll/pinch, keyboard orbit/reset, actual oven interaction, the
front threshold, return from the village, remembered placement choices, tall
witch/bunny costumes and a legible bow game. Review images:
[desktop](nancy-whole-home-1100.png), [phone](nancy-whole-home-390.png).
The release gate now includes 22 browser suites across the existing five groups.
Publication evidence follows those checks.
This delivery changes framing/layout and integrates existing Blender exports;
it does not claim new Blender source authoring or physical Safari verification.


### Verified whole-home publication

Release candidate `919db62` was published by [Pages run 42863340734](https://github.com/hmlim123/hellokittygame/actions/runs/42863340734). All 241 rule/app/server checks and all 22 browser suites across five groups pass. Pages publishes the exact tested artifact. The website archive records that source candidate rather than the following documentation commit.

The local home journey passes four viewport sizes, real touch pinching, scroll zoom, orbit/reset, actual oven/door actions, remembered decorations, tall editions and the closer little-game camera. Existing petting, teddy/high-five, baking/tea, postcards, backup/restore, 360 controls and complete earlier quest journeys pass without page errors. A light contact shadow anchors Kitty to the rug. [Current phone card](nancy-whole-home-card.png).

Play: <https://hmlim123.github.io/hellokittygame/?v=gift-20&update=home-33>. Physical phone and Safari review remains pending. Blender source remains `1595fd5`; this is a home layout/camera update using the existing source exports. Private visits retain the previous Render setup requirements.

## Blender-authored studio house · v3.2.0 · 2026-11-10

The user requested a studio with a kitchen and the furnishings of a real house,
using Blender as needed. This delivery authors a complete original editable
studio in Blender 4.3.2: bed/nightstand, shower and bathroom fittings, kitchen
with stove/oven/sink/fridge, dining table/chairs, sofa/coffee table, writing desk,
wardrobe, collection shelf, window, entry steps and rounded floor/trim. Source
commit `61c6119` in `hellokitty3D` contains the `.blend`, authoring/export scripts,
clean Eevee preview and matching web export. No character animation source is
replaced. The static house does not add indoor walking or lying/sitting poses.

The runtime loads the actual exported house (2,091,392 bytes / 41,803 triangles).
Individual high-detail furniture remains editable in the `.blend`; the exporter
combines/reduces only its in-memory browser copy and never saves over the source.
The manifest records exact source/script hashes and 39 transformed furniture
anchors. Saved spot IDs still work: decorations, six shelf friends, six postcards
and earned souvenirs attach to the actual surfaces. Kitty stands on the rug.
Frame anchors keep the existing picture clear of the bedroom print and all six
postcards; a real-geometry overlap check covers both saved wall positions.
Cutaway walls hide when orbiting, and rain attaches to the new window. Friend
arrivals enter through the clear aisle beside the desk before waving by Kitty.

Tapping the oven opens baking, wardrobe opens inventory, desk opens Nancy’s
letter, sofa opens Play together, and bed toggles evening lamplight with Kitty’s
existing sleepy expression. Settings exposes the same saved light choice using
the existing `room.night` field. The village doorstep and the three main buttons
remain. No gift reset, save schema replacement, or new activity panel is added.

Local acceptance: all 244 rule/app/server checks pass, including new real-GLB
geometry-budget, unobstructed interaction-ray and furniture-support checks.
The expanded home browser journey passes at 1100×1060, 320×568, 390×844 and
844×390: actual oven/wardrobe/desk/sofa/bed taps, saved lighting across reload,
settings lighting toggle, floor framing, tall editions, orbit/reset, real touch
pinch, village return, remembered decorations and legible bow game. The exact
production artifact must pass all 22 browser suites across five groups before
publication. Physical phone/Mac Safari testing remains pending.

Reviewed studio images: [desktop](nancy-studio-home-desktop.png),
[phone](nancy-studio-home-phone.png).

Blender download: `/workspace/nancy-studio-home-blender.zip` includes matching
source, scripts, preview and export. Share link after verified publication:
<https://hmlim123.github.io/hellokittygame/?v=gift-20&update=studio-34>.


### Verified studio publication

Release candidate `c41c1fb` was published by [Pages run 42881417842](https://github.com/hmlim123/hellokittygame/actions/runs/42881417842). All 244 rule/app/server checks and all 22 browser suites across five groups pass. Pages publishes the exact tested artifact. The final gate retains the existing step/hop/paw/face dance checks.

The local studio journey passes four viewport sizes, actual furniture taps, saved lamplight, real touch pinching, orbit/reset, tall editions, village return and existing decorations. Local baking/delivery, rain/layout persistence, petting, teddy/high-five, tea, postcards, reading preferences and backup/restore journeys pass without page errors. Fresh-player screenshots were reviewed after separating the frames. Real-geometry checks cover all six postcard positions and each saved wall-frame position.

Blender house source is `61c6119` in `hellokitty3D`; character animation sources remain unchanged. The download contains the matching editable house, scripts, preview and browser export. Its source checksum and GLB bytes match the game package. The website archive records deployed source `c41c1fb`, rather than this documentation commit.

Play/share: <https://hmlim123.github.io/hellokittygame/?v=gift-20&update=studio-34>. Nancy’s progress and permanent gift marker remain intact. Physical phone and Mac Safari review remains pending; browser emulation and a successful Pages deployment do not establish physical-device acceptance.


## Playable home and mobile follow camera · v3.3.0 · 2026-11-11

The user confirmed that the studio still felt like a display rather than an
Animal Crossing-inspired playable place, and prioritized Nancy’s mobile use.
This milestone adds one complete indoor loop: walk around furniture → approach
the dining chair → turn/sit → pick up/sip/replace a cup → stand → walk to the
kitchen or doorstep → visit friends → return inside at the entrance.

The default camera now follows Kitty at a closer, stable angle. Pinch changes
the closer view, and a Whole house option retains orbit/overview. Occluding tall
furniture fades locally. Phone portrait and landscape layouts allocate most of
the viewport to the scene, place the thumb and contextual action inside it, and
keep the three main room buttons. All touch controls have at least 44px targets.
Notifications stay clear of the controls. The village uses a closer camera and
follows to its edges without pushing Kitty offscreen.

Navigation, approach helpers, actual furniture footprints and raised supporting
surfaces come from the Blender export. The coffee table, dining chair and desk
stool leave usable paths. Individual bathroom fittings permit the open doorway;
bathing is not simulated. A Rapier character controller and bounded fixed-step
input drive indoor walking. Distance controls walking phase, and planted feet
retain their world position. Movement stops on interruption or a released thumb.

Source `6f78ef5` in hellokitty3D adds six separate editable home-motion projects,
leaving all original character projects and earlier clips unchanged. Each small
controller-only GLB has seven authored clips. Body/seat height, cup/tray contact,
lift/sip and return-to-floor checks cover all six editions. Source/author/export
checksums and the precise source revision are retained. Sitting locks walking;
petting and gestures requested while seated wait for a safe stand-up sequence.
Momo and Pip acknowledge a nearby player and glance toward their café/garden,
while the existing saved gift/visit conversations remain. This is a small daily
idle routine, not a calendar or free-roaming NPC schedule.

Indoor position and tea moments extend existing cozy progress. Old saves gain a
safe spawn, malformed/blocked positions recover safely, and backup/restore keeps
the new fields. Letter, outfits, items, collections, quests and the permanent
first-gift marker remain intact. No additional reset marker is introduced.

Local rule/app/server checks: 252 pass. Meaningful checks cover real exported
route connectivity, blocked movement, safe saves/backups, planted feet and all
six Blender chair/cup performances. New phone journeys cover real touch steering,
cancellation, follow/pinch camera, the tea interaction and progress restoration.
The full release gate now has 23 browser suites across five groups. Publication
and final browser evidence are recorded after the exact artifact passes.
Physical phone/Mac Safari review remains pending; emulation is not physical-device
acceptance. Public share link after verified deployment:
<https://hmlim123.github.io/hellokittygame/?v=gift-20&update=home-life-35>.


### Final local playable-home review

Release candidate `3372550` passes the final 390×844 touch journey after the cup
was consolidated into one continuous world-space prop. Its grip follows the
exported paw socket during pickup, holding and sipping, then returns to the
tray. The same journey checks petting after standing, village return and a
saved position behind foreground furniture. Earlier full local runs cover
320×568 and 844×390 too. Desktop empty/occupied-paw dance and narrow-phone
reduced motion pass on this exact candidate.

Reviewed screenshots: [follow camera](nancy-home-follow-phone.png),
[seated tea](nancy-home-tea-phone.png), [foreground fading](nancy-home-foreground-phone.png),
[connected village](nancy-home-village-phone.png).

`nancy-playable-home-blenders.zip` contains the editable house and six separate
home-motion projects, preview, export scripts, helper and exact matching GLBs.
All seven source checksums and all exported bytes match the game manifests at
private source revision `6f78ef56b8e8961e415acf454f503220965174d0`.


The animation request guard retains the complete performance request and its
motion preference. Baking can advance from decorating to presenting the tray
even when those local performances share the same replay counter. The existing
real-interface Blender performance journey passes: stir → decorate → present →
give → bow → reduced-motion replay, followed by both NPC greeting checks.


A separate 390×844 local review seats all six editions and checks cup/socket
alignment, visible full-height framing and standing. All six pass without page
errors. [Moonlight Witch](nancy-home-witch-phone.png) and
[Silver Bunny](nancy-home-bunny-phone.png) screenshots were reviewed as well as
the original edition. This uses Chromium touch emulation, not physical Safari.


### Verified playable-home publication

Release candidate `3372550b90b6441bfed87089ad0d10443057f55f` was published by
[Pages run 43101411432](https://github.com/hmlim123/hellokittygame/actions/runs/43101411432).
All 252 rule/app/server checks and all 23 browser suites across five groups pass.
The Pages job publishes the exact production artifact used by those five groups.
The baking presentation regression found by the first gate was reproduced and
corrected; the existing full Blender performance journey passes unchanged.

The default mobile follow view, actual captured touch input, pinch, overview,
walking around furniture, chair/cup/stand sequence, safely queued petting,
village return and restored progress pass. Local checks cover portrait 320×568
and 390×844, landscape 844×390 and desktop 1100×1060. All six editions have a
separate seated framing/cup review. Foreground furniture fades when it would
obscure Kitty. The home, café/delivery/garden loop, earlier stories, inventory,
decorations, keepsakes, backups and letter remain covered by the release gate.

The Blender archive contains seven editable projects at private source
`6f78ef56b8e8961e415acf454f503220965174d0`: the house plus six separate home-motion
editions. Source checksums and exported GLB bytes match the game manifests.
The downloadable website archive records deployed runtime `3372550`, rather
than the subsequent documentation commit.

Play/share:
<https://hmlim123.github.io/hellokittygame/?v=gift-20&update=home-life-35>.
Nancy’s progress and permanent gift marker remain intact. Physical phone and
Mac Safari testing remains pending; Chromium emulation and a verified Pages
deployment do not establish physical-device acceptance.


## Baking together · v3.4.0 · 2026-11-11

The user requested a better baking feature. This update polishes the existing
activity: one five-step guide, cutter choices beside the work, a smaller mobile
workspace and one clear current instruction. The assisted path remains available
as a secondary button. The original Blender stirring, cutter, tray, sprinkle,
presenting and bow animations remain the performances; no new Blender source
project is claimed by this release.

After the tray reaches the oven, a short 2.4-second warm moment lights its window.
Reduced motion skips the pause. Backgrounding/blur or closing stops the transient
sequence; reopening resumes saved preparation instead of granting completion.
Cutter changes after pressing retain mixed dough but require another cut. Undo
removes only the latest decoration, preserves icing and saves the resulting design.
It cannot edit an already given gift. Procedural 3D cookie toppings now match the
chosen heart/star/berry type, cupcake toppings follow the frosting surface, and
unbaked dough has no icing. Shared Blender character/prop assets are unchanged.

All 257 local rule/app/server checks pass, including saved undo/gift immutability
and re-cut ordering. A new browser journey checks five-step guidance, interruption
recovery, changing the pressed shape, saved decoration/undo, one gift and replay
at 390×844 with animation and 320×568 with reduced motion. The existing hands-on
stir/press/oven and delivery/gift-memory journey passes too. Final camera review,
production-artifact regression and publication are recorded after verification.
The full gate has 24 browser suites across five groups. Preserve the permanent
gift marker and all existing progress; this is not a reset release. Physical
phone/Mac Safari review remains pending.


The full baking gate also exposed an intermittent short-tap home movement failure
in landscape. The previous fallback ignored a tap once even one physics tick had
moved Kitty, leaving a much shorter step at some frame timings. A pure input rule
now completes the same small target from the gesture origin for zero through
four ticks, uses the live rendered position rather than the slower UI snapshot,
and never queues a reverse step after sufficient movement. The same shared thumb
control uses live village positions. Cancellation and blur still never queue a
step. Three deterministic timing tests pass; the existing real touch journey's
movement and stopping assertions remain unchanged.


### Verified baking publication

Release candidate `26969b9ff6a245a8f32ba975468aa8e470f91fab` was published by
[Pages run 43121227859](https://github.com/hmlim123/hellokittygame/actions/runs/43121227859).
All 257 rule/app/server checks and all 24 browser suites across five groups pass.
The Pages job publishes the exact artifact used by the five browser groups.

The new baking journey verifies ordered steps, re-cutting, normal warm-oven
recovery, reduced-motion preparation, persisted decoration undo, one gift and
starting again. The existing real circular-stir test now cancels after visible
progress has moved, checks that both the gauge and saved preparation return to
the prior step, then completes preparation and a remembered delivery. The full
Blender performance, cozy/backup/reading, home and village journeys remain in
the gate. All home touch viewports also pass locally with the corrected short
step, including landscape; movement and stopping assertions were retained.

Reviewed images: [phone guide](nancy-baking-guide-phone.png),
[warm oven](nancy-baking-warm-phone.png), [cookie design](nancy-baking-design-phone.png).
The worktop is narrower and the camera raised to show the Blender oven window;
worktop height and authored hand-contact positions are preserved. The website
archive records runtime `26969b9`, rather than the subsequent documentation
commit. Character/prop Blender source projects remain unchanged by this release.

Play/share: <https://hmlim123.github.io/hellokittygame/?v=gift-20&update=baking-36>.
The permanent gift marker and Nancy’s progress are preserved. Physical phone and
Mac Safari review remains pending; Chromium touch emulation and a successful
Pages publication do not establish physical-device acceptance.

## Together activity integration · v3.7.0 · 2026-11-13

The previous handoff had pushed seven editable together-motion projects to
`hellokitty3D`, but the game at `6aba05a` did not contain their runtime integration.
The last confirmed published client was v3.6.0 (`e545b2d`). The existing production
Worker answers health checks but has the earlier protocol. Source and publication
are tracked separately below.

This milestone integrates the unchanged seven GLB/JSON pairs from Blender source
`e38cb3686e11a7fd1dd37f6ad9e3773e84a2fc92`. The private-visit panel has a partner
close-up, a two-character activity view and a landscape layout beside chat.
The activity view uses the real character meshes and authored controller clips,
not substitute character geometry. Imported controller translations subtract
loader pivot offsets; relaxed-paw morphs follow the source occupied-paw envelope.
The high-five approaches to the source's 0.84-unit contact spacing. Paired waves,
high-fives and celebrations share a server timestamp; interruption fades actions.

Baking is an authoritative cooperative sequence: Nancy mixes, Melody decorates,
Nancy presents the cookies and contributes them to the shared picnic. Role,
step, active-duration and revision checks reject out-of-order or stale packets.
These activities take place in the visit panel; they do not move the village
avatars to a bench or introduce seated tea performances. The broader arrival
choreography and bench-tea ideas remain later work.

Shared photo requests use a three-second countdown, front-facing poses and a
framed downloadable PNG. Nancy can explicitly keep its thumbnail on her existing
wall. Shared sunshine, sunset and rain affect the activity view; rain uses the
existing per-browser opt-in sound setting and global Sound switch. These choices
do not reset Nancy's home, inventory, letter or progress.

The new authenticated `/meeting` route lets the fixed Melody account find Nancy's
open village without another copied invitation. Existing invitation links remain
available. Capability negotiation hides the reunion control on an older service.
A transient disconnect retains the remote avatar, chat, unsent message and shared
activity. Reconnection replans a pending walking destination from the accepted
position without reopening a dismissed visit panel or forcing another mode change.

Local validation: production build and strict TypeScript pass; all 281 checks
pass (102 Node rules, 152 Vitest, 17 Node service, 10 Cloudflare runtime). New
checks cover cooperative roles/order, stale revisions, cancellation, authenticated
reunion discovery and shared activity restoration after a real socket reconnect.
Phone browser journeys and final publication are recorded after completion.
This is Chromium emulation; physical phone/Mac Safari acceptance remains pending.

The existing production Worker must also receive the new server source. Redeploy
that same Worker to preserve its two accounts and SQLite storage; do not create a
replacement service, change its bindings or rotate its setup key as an upgrade.

## Small things to do together

- Play **Bell and chimes** from Village projects or at the instruments. Nancy chooses a rhythm at the plaza bell and Melody chooses one at the café porch. Either player can start the duet when both are in place. Both devices use the same start time. Turn on sound and sound effects to hear it.
- Open **Find Pip’s lost button** to get a picture on one phone and a landmark clue on the other. Compare clues, walk to the spot, search, and bring the button back to Pip for a guestbook stamp. The next round swaps the clue roles.
- Open **Kitty’s guestbook** by her front door. Each player can leave one stamp and an optional line per private visit. Both can read earlier entries and edit their own entry during that visit.
- Open **Café window seat** to choose a shared blanket and individual drinks. Sit together to start a minute of rain, then stay as long as you like. The existing voice call stays available.
- In **Picnic outing**, the picnic host picks the spot, flowers, and music. The cook chooses the food and sets it out. After saving an outing, begin a new visit to swap jobs.

## Make the choices visible

- Café desserts keep the same shape, dough and icing from the tray to each
  plate. Rescuing a crumbled batch adds its crumbs to the sundaes at the
  counter. Tasting a cookie leaves matching crumbs and tasting a sundae
  leaves its dish. The chosen dessert travels with the tray in a rain move.
- Giving Pip the leftover plate keeps the original dessert in the garden for
  the current visit. In a fresh private visit, a note and a flower appear
  near Pip’s garden bench. The scrapbook can lead you to the note.
- Together Corner uses the saved bench, lantern color and frame position.
  Fern visits the bench. The framed photo faces the path, and the lantern
  lights the ground at dusk. Both players can use the corner’s dusk control
  during a private visit.
- The shared tray settles with a low clack, watering has a short splash
  against soil, and the chase begins with a bell. The cues respect each
  player’s sound settings.
- The scrapbook walks players to a saved place, including the café awning
  after a rainy picnic. Recent festival photos preserve the selected photo
  spot. Earlier cards use the festival plaza or picnic table when the original
  location was not recorded. Either player can invite the other to make a
  saved café recipe with its original tea.
