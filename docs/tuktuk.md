# Tuk-tuk radar

## The live connection

Connected since 22 December 2026. These steps are for a copy of the project or a new Supabase project. Without them only tabs of the same browser see each other, and the status says "Not live yet".

1. Make a free project at [supabase.com](https://supabase.com). Region: Mumbai (`ap-south-1`). No tables are needed.
2. In the project, copy two values: the **Project URL** (`https://xxxx.supabase.co`) and the **publishable** key (`sb_publishable_...`, or the older `anon` key). Never the secret or `service_role` key: the build stops if it finds one.
3. On GitHub, edit [`campus/tuktuk/config.json`](../campus/tuktuk/config.json), paste them between the quotes, and commit to `main`. The site updates itself in a few minutes.
4. Open the page on two phones. The status should say **Live**.

If it stays on "Connecting", check in Supabase under Realtime > Settings that public access to channels is allowed.

Instead of the file, the repository variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` can be set (Settings > Secrets and variables > Actions); they win over the file. Then run the `pages` workflow.

## Addresses

| Who | Light map | 3D twin |
| --- | --- | --- |
| Students | `/tuktuk/#student` | `/#student` |
| Drivers | `/tuktuk/#driver`, or `#driver?auto=UK06%20TA%201234` to fill in the number | `/#driver` |
| Demo (made-up tuk-tuks, never sent over the internet) | `#student?demo` | `#student?demo` |
| QR stickers | `/tuktuk/qr.html` | |

## How it works

| File (`campus/tuktuk/`) | Job |
| --- | --- |
| `radarSync.js` | Supabase Realtime Broadcast and `BroadcastChannel`; cleans every message received |
| `radarGeo.js` | projection, road graph distances, landmarks, direction, demo |
| `uiOverlay.js` | student and driver screens and markers, on either map |
| `twinLayer.js`, `lightMap.js` | the 3D twin and the 2D canvas as interchangeable maps |

- Channels: `tuktuk:live` (`ping`, `off`) and `students:waiting` (`wait`, `cancel`, `hello`). Nothing is written to a database.
- A tuk-tuk sends every 5 s while moving, every 12 s while parked, and at once when its seats change. It fades after 30 s of silence and disappears after 90 s.
- Distance is along the roads (Dijkstra on the twin's road graph). Minutes assume 10 to 28 km/h, or 15 km/h for a parked one. "Coming to you" means the road distance has been falling.
- A waiting pin is put on the nearest road, carries no name, and ends after 10 minutes.
- The projection uses the twin's own 110,540 m per degree of latitude. 111,320 would put markers up to 30 m off the roads.
- `node --test tools/tuktuk.test.mjs` checks the logic. `node tools/make_site.mjs` builds `site/`.

## Limits to know before a wide launch

- **Messages.** Supabase counts one message for each send plus one for each phone that receives it. The free plan has 2 million a month, 200 phones at once and 100 messages a second. With 5 moving tuk-tuks and 10 students watching that is 11 messages a second, about 50 hours a month; with 50 students, about 11 hours. Enough for a pilot, not for the whole campus all day. The next step then is a small server that sends all positions together in one message.
- **Trust.** With no login, anyone who opens the page could send a false tuk-tuk or waiting pin. Messages are cleaned so they cannot run code or flood the map, but they are not proof. A PIN per auto would fix this.
- **Public positions.** Anyone with the link can see drivers on duty and waiting pins.
- **Drivers must keep the page open.** Browsers stop location when the driver opens another app or locks the phone. The screen is kept awake while on duty. Working in the background needs an Android app.
