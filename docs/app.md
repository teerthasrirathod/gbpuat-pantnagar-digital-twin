# Pantnagar Campus app

A trial app made by students. It is not an official university service.

## Student services and exam dates

- `services.js` holds links to the university's own pages (fees, documents, registration, scholarships, library) and phone numbers, checked on 23 December 2026. The app opens them; it never asks for a student ID, password or card.
- `exams.js` holds the dates of 668 course sittings from the university's final examination PDF for 2026-27, I Sem. `tools/exam_schedule.py` makes it and stops if a room's date, or a college's printed course total, does not agree. Student IDs, rooms and teachers are left out on purpose. **Make it again if the university publishes a new schedule**, and update it every semester.
- **No dues** is a working demo on one phone for Ph.D., Master's (offices of the university's PGS-13 Revised form) and B.Tech. No office is connected. It can fill in the student's part of PGS-13 for printing; signatures stay empty. Real use needs sign-in for students and offices, a database with access rules, and the university's authority.
- **Campus market** (`market.js`) is a preview: offers of a skill, product or service stay on the phone and travel inside a link, without the photo. Phone numbers are refused and no money is taken. A shared market needs sign-in and someone who can remove bad offers, and the university has to say whether selling is allowed on campus.
- **Look.** All styles are in `style.css`. Each section has one colour and icon (`SEC` in `app.js`); `page()` opens every screen with a band in that colour, and a tapped icon grows into it. Yellow is kept for the one main action. The type is Anek Latin (`anek.woff2`). `sky.js` colours the home screen by the real height of the sun over Pantnagar; the building and tuk-tuk in it are drawings. `find.js` is the search: add a line to `SCREENS` for every new screen.
- The first screen is Register or Log in, also when the server cannot be reached. Installing is a button there, on Home and under You. The old introduction film (`reel.mp4`) shows the old look and is no longer used.
- **Phone numbers.** A person may log in with a mobile number and a PIN of 6 digits or more. No SMS is sent, so the number is not proven. Supabase stores it as `91…@phone.pantnagar.invalid`, an address that can never get mail (`A.loginId`). Real SMS codes need a paid sender and DLT registration in India. Drivers register in Hindi from the first screen or from the driver page (`#driver`). Going on duty does not need an account yet, so a false driver is still possible.
- **Exam reminders** are a calendar file (`A.examCalendar`) that rings at 7:30 the evening before.
- **Accounts.** People register with name, college, year, email and password, or with Google if it is enabled. Registering opens by itself when **Confirm email** is off in Supabase (Authentication, Sign In / Providers, Email). Emails are then **not proven**, so they never get the university mark; only a Google university account does. Nobody can reset a forgotten password by email until the project has its own email sender (custom SMTP). Before turning Google on, turn **Confirm email** back on, or someone could register another person's address first. Emergency numbers never need an account.
- **Notifications.** Off until a person taps Turn on; the phone then asks too. A market message notifies the other person, without its text. An admin (`profiles.admin`, set by hand in Supabase) can send up to 3 notices a day to everybody from Notices. The database calls the `push` Edge Function (`supabase/functions/push`), which made its own signing key; nobody has a copy. On iPhone they work only in the installed app (iOS 16.4 or later).
- **iPhone.** Apple gives web pages no install button. "Install on iPhone" shows the taps for the browser in use (`iosGuide` in `app.js`); check them when a new iOS comes out. An app on the iPhone home screen keeps its own data, apart from Safari, so people register or log in there.
- The logo (`logo-poster-*.png`) is the square middle of the twilight poster: CBSH, the statue, the blue tuk-tuk and the app on a phone. The scene is made with AI. `logo-poster-mask.png` has a margin for phones that cut icons round. Give the files a new name when the logo changes, or installed phones keep the old icon.
- The market and Ask Pantnagar are linked: an ask shows shared offers that fit it (needs sign-in), and a market search that finds nothing becomes an ask.
- My groups is a preview: see [groups.md](groups.md).
- `study.js` is **Study for exams**: outlines become units and topics, with a daily pace until the exam. A topic counts as done when four questions about it can be answered without notes. An outline reaches classmates inside a link; nothing is collected centrally yet.
- `outlines.js` holds 12 outlines copied from the university's B.Tech Mechanical curriculum (2022 batch). No other unit-wise outline for the exam list was found on gbpuat.ac.in or gbpuat-tech.ac.in on 23 December 2026. TIP306 and TIP403 were left out because the name in the curriculum differs from the exam list.
- Ready-made questions exist only for courses with a published outline. They were written with AI help and **no teacher has checked them**.
- `reel.mp4` is the introduction, `campus.mp4` a flight over the 3D twin, `club.jpg` a picture of the Gene Rider Club site.

## The 12 ADD VALUE themes: what exists

Themes from the university's competition notice of October 2026. "Plan" means the Sandbox in the 3D twin: it calculates the effect of things that are **not** installed. "App" means the tools in `campus/app`. Nothing below is physical infrastructure.

| Theme | Plan (simulation) | App (data on one phone) | Still missing |
| --- | --- | --- | --- |
| 1 Waste recycling | Bin places, walking reach, cost | Report a full bin | Segregation, collection, recycling, a team that receives reports |
| 2 Hostel Wi-Fi | Coverage per floor, access points, cost | Note weak spots | Measurements in hostels, a record of existing access points |
| 3 Vending machines | Places, reach, cost | - | Machines, stock, demand |
| 4 Water recycling | Rainwater only | Estimate of reuse for one hostel | Meter readings, treatment plant, water testing |
| 5 Bicycle sharing | Dock places, reach, cost | Lending list for one desk; report an abandoned bicycle | Bicycles, permission to use them, locks, several desks |
| 6 Landscaping | Gardens, trees, benches in 3D | - | Planting plan, upkeep |
| 7 No dues | - | Working demo of all offices at once, dues to settle, advisor's certificate; prints a filled PGS-13 | Student records, sign-in, authority from the university |
| 8 Campus lighting | Light on roads against IS 1944, cost | Report a broken light | Map of the real lights, lux readings |
| 9 Tree tagging | Species, girth and health in a plan | Tree record, printable QR tag | Checked species, one shared register, weatherproof tags |
| 10 Clean and green | Trees, solar, rainwater | Reports and tree list | Cleaning and garden teams connected |
| 11 Food waste | - | Weighing log, waste per person, amount to cook | A mess that takes part, redistribution partner |
| 12 Monkeys and stray animals | - | Sighting notes, bite first aid | Animal-care team, a humane plan |

The tuk-tuk radar is outside the 12 themes and is the only part that shares live data between phones.

## Against the competition notice (pages 3 and 4)

The notice gives 20 October 2026 as the last date. That date has passed; no extension has been verified, and nothing here assumes the project is still eligible or was entered. The notice also asks for teams of 3 to 5 students.

| Criterion | What supports it today | What is missing |
| --- | --- | --- |
| Innovativeness | Campus twin with simulation and budgets, a live tuk-tuk trial, tree tags that carry their own record | A check of similar projects elsewhere |
| Feasibility | The software runs and is tested | Field tests, Wi-Fi and light measurements, any university office taking part |
| Replicability | Built from open data by one pipeline; the app needs no server | Never tried on a second campus; no LICENSE file, so others have no clear right to reuse the code |
| Cost-effectiveness | No hosting cost at trial size; every plan has a cost estimate | Quotations, and one measured saving |

| Suggested proposal part | In [add-value-proposal.md](add-value-proposal.md) |
| --- | --- |
| Title, problem, objectives | Written |
| Proposed solution | Written before this app; says the tool serves "every suggested theme", which was not true. Use the table above |
| Methodology | Written, but its weeks have passed. Add the tuk-tuk field test |
| Estimated budget | Draft, 1,82,600 rupees; rates not checked against quotations |
| Expected outcomes | Written; they are simulation results, not measurements |
| Sustainability and replicability | Written; claims an MIT licence that is not in the repository |
| Team details | **Blank** |

## How it works

- `logic.js`: storage, cleaning of every record, calculations. `app.js`: screens. `sw.js`: opening without internet. The map and place names come from `campus/tuktuk`.
- Records are kept in the browser's local storage. **Backup** saves them to a file and adds a file from another phone. Clearing the browser deletes them.
- A tree tag's QR code holds the whole record in the link, so it can be read without a server. It also means a tag must be printed again when the record changes, and that anyone could print a false one. Tree IDs are random and do not depend on the twin's tree list.
- **Water:** used = residents × litres. Treated = used × share of bath and wash water × share recovered. Reused = the smaller of treated and what flushing and the garden need. 135 litres a person a day is a common Indian design figure; 60%, 80%, 30 litres and 4 litres per m² are starting guesses to replace with measurements. Residents are guessed at 12 m² of floor each, as in the Sandbox.
- **Food:** waste per person = (left in pots + plate waste) ÷ people. Next amount = (cooked − left in pots) ÷ people × people expected + 5%, from up to 21 latest meals.
- `node --test tools/app.test.mjs` checks the logic; `node tools/make_site.mjs` builds `site/app/`.

## Making it an app

| Way | What you get | Needs | Cost |
| --- | --- | --- | --- |
| **Install from the browser** (built) | Icon, full screen, opens without internet, on Android and iPhone | Publishing the site | None |
| **Android package of the site** (Trusted Web Activity) | An APK or a Play Store listing showing the same site; updates by itself | Android tools, a signing key, a check file at the root of `teerthasrirathod.github.io` (a second repository) | Play Store developer fee, only for a listing |
| **Android app with native parts** (Capacitor) | The same screens, plus location that keeps working when a driver locks the phone | Android tools, a signing key, new code for background location, a privacy policy; Google reviews background location | As above |
| **iPhone app** | App Store listing | A Mac, an Apple developer account; Apple often refuses apps that only show a website | Apple's yearly fee |

Suggested order: install from the browser now; a Capacitor app for **drivers** only if the field test shows that locked phones are the real problem.

## Before others rely on it

1. Reports reach nobody. A shared list needs a database, a person at the university who owns it, and rules for who can read it.
2. No dues must not be used for real without the university: it needs student records and authority.
3. Names in the bicycle and no-dues lists are personal data. They stay on the phone, but are in the backup file.

## Logo and pictures

`icon-192.png` and `icon-512.png` are copies of the logo. `scene.jpg` (top of the home screen) and `og-poster.jpg` (the preview when the link is shared) are AI-made: the building follows CBSH and the statue follows the campus statue of Govind Ballabh Pant, but they do not stand together like this.

When the logo changes, give the icon files new names (now `logo-poster-192.png`, `logo-poster-512.png`) and update both manifests: Chrome updates an installed app's icon only when its address changes. The old `icon-*.png` names stay for phones that still ask for them.
