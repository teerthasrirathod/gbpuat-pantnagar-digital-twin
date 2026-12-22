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

## What it needs to become real

1. **Sign-in**, so a person is who they say.
2. **Someone who confirms levels.** Nobody may choose "Warden" for themselves. A head confirms those in charge; those in charge confirm members.
3. **A database with access rules on the server** (Supabase tables with row-level security), tested by trying to read what one should not.
4. **Rules for people's data**: who can read complaints, how long talk and attendance are kept, how to leave, how to report abuse, and a privacy page. Access levels are not encryption: whoever runs the database can technically read it, and people must be told so.
5. **A pilot with one hostel or one class**, before the campus.

Attendance kept here is a group's own list. It is not the university's official attendance.
