# My groups: one roof for Pantnagar

**Idea.** A student registers once (name, college, programme, batch, department, lab, hostel, societies) and is placed in the right groups. Each group has the same few rooms. What a person can open depends on their level in that group.

**Today it is a preview on one phone.** There is no sign-in, nobody else is in the groups, and the "Preview as" switch only shows how the levels will look. Hiding a room in a web page protects nothing: protection starts when a server checks who is asking.

## Groups and levels

| Group | 1 Member | 2 In charge | 3 Head | Their private room |
| --- | --- | --- | --- | --- |
| Class | Student | Class representative | Advisor | Reps and advisor |
| Department | Student | Faculty | Head | Faculty |
| Lab | Member | Guide | Lab head | Guides |
| College | Student | Faculty | Dean | Faculty and dean |
| Hostel | Resident | Warden | Chief warden | Wardens |
| Society | Member | Coordinator | Staff counsellor | Coordinators |

## Two ways to sign in

1. **University email** (`@gbpuat.ac.in`, `@gbpuat-tech.ac.in`). A code sent to the address proves who the student is.
2. **No university email.** The student sends a request with name and student ID to their advisor, warden or wing counsellor, who approves it if they know the student. Until then only public posts are open.

Either way a person comes in as an ordinary member. Higher levels are given only by someone above. A wing counsellor can confirm residents, but does not see the wardens' room or other people's complaints.

The app shows both ways as a preview: no code is sent and no address is checked. The institution has to decide who may approve, who appoints the approvers, and who sees a complaint about a warden.

## Showing it

Open `/app/#example`: a made-up campus kept in memory only, so it never mixes with what is saved on the phone. As Asha, a student without a university email: she waits with only public posts open; **Preview what they see** opens the warden's side; **Approve**; switch back to Resident, and her rooms open. Then compare Complaints and the Wardens' room at each level.

## Rooms

| Room | Who reads | Who writes |
| --- | --- | --- |
| Posts: events, brochures, news | Everyone on campus | In charge |
| Talk | Members | Members |
| Tasks: who, by when, state | Members, and the group a task is sent to | Members |
| Attendance | In charge; a member sees only their own | In charge |
| Complaints (hostel, department, college) | In charge; a member sees only their own | Members |
| The private room | In charge and head only | In charge and head |

A task sent to another group shows in both. That is the link *between* groups; the rooms are what is *inside* one. The rules are in `campus/app/groups.js` and tested in `tools/app.test.mjs`.

## Ask Pantnagar

Anyone can ask for anything, small or big, by name or anonymously: a machine for a hostel, a blanket for a stray dog, where to print at night. Each ask is one thread. It is kept uncluttered by design:

- **Repeats are caught while typing**, and "I want this too" counts people instead of collecting "same here" comments. The most wanted come first.
- **An ask is closed only with a one-line answer.** The Solved list shows just the question and that answer, so it becomes a small searchable handbook of the campus.
- **It leads somewhere**: someone presses "I can help" (with their name), or the asker gives it to a group, where it becomes a task.

Anonymous asks store no name on the phone. **In a real version this has to be decided and told to people:** either nobody can ever find the author, or a small named team can when someone is threatened. Moderation, a report button and a time limit for quiet asks are also needed before it opens to the campus.

## What it needs to become real

1. **Sign-in** that really checks, in the two ways above.
2. **Someone who confirms levels.** Nobody may choose "Warden" for themselves. A head confirms those in charge; those in charge confirm members.
3. **A database with access rules on the server** (Supabase tables with row-level security), tested by trying to read what one should not.
4. **Rules for people's data**: who can read complaints, how long talk and attendance are kept, how to leave, how to report abuse, and a privacy page. Access levels are not encryption: whoever runs the database can technically read it, and people must be told so.
5. **A pilot with one hostel or one class**, before the campus.

Attendance kept here is a group's own list. It is not the university's official attendance.
