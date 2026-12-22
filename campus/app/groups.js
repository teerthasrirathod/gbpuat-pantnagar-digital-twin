/* My groups: one place for a student's class, department, college, lab, hostel and societies. This file is the model, without
   any DOM code: who a person is, which groups that puts them in, and which rooms each level may open. The screens are in app.js.
   TRIAL: everything is on one phone, so the levels here only SHOW how access will work. Real protection needs sign-in and rules
   enforced by a server; hiding a room in the page protects nothing. See docs/groups.md. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {});
  // levels: 1 member, 2 in charge, 3 head. `staff` is the name of the room for levels 2 and 3. A hostel also has wing
  // counsellors at 1.5: they see what a resident sees, and can confirm who lives there. `confirm` is the lowest level that may
  // confirm a student who has no university email.
  A.TYPES = {
    class: { label: "Class", levels: ["Student", "Class representative", "Advisor"], confirm: 3, staff: "Reps and advisor", color: "#1d5fc4" },
    department: { label: "Department", levels: ["Student", "Faculty", "Head"], staff: "Faculty", color: "#6a3d9a", complaints: true },
    lab: { label: "Lab", levels: ["Member", "Guide", "Lab head"], staff: "Guides", color: "#0b7285" },
    college: { label: "College", levels: ["Student", "Faculty", "Dean"], staff: "Faculty and dean", color: "#8a4b08", complaints: true },
    hostel: { label: "Hostel", levels: ["Resident", "Warden", "Chief warden"], helper: "Wing counsellor", confirm: 1.5, staff: "Wardens", color: "#17703c", complaints: true },
    society: { label: "Society", levels: ["Member", "Coordinator", "Staff counsellor"], staff: "Coordinators", color: "#b3261e" },
  };
  // `read` and `write` are the lowest level allowed; 0 is anyone on campus. Complaints: a member sees only their own.
  A.ROOMS = {
    posts: { name: "Posts", read: 0, write: 2, who: "Everyone on campus can read. Those in charge can post." },
    talk: { name: "Talk", read: 1, write: 1, who: "Members of this group only." },
    tasks: { name: "Tasks", read: 1, write: 1, who: "Members of this group, and the group a task is sent to." },
    roll: { name: "Attendance", read: 1, write: 2, who: "Those in charge take it. A member sees only their own." },
    complaints: { name: "Complaints", read: 1, write: 1, who: "You see only your own. Those in charge see all of them." },
    staff: { name: "", read: 2, write: 2, who: "Hidden from members." },
    requests: { name: "Requests", read: 1.5, write: 1.5, who: "Students without a university email who ask to be confirmed. Approve only someone you know." },
  };
  A.rooms = (type, level) => Object.keys(A.ROOMS).filter((r) => A.ROOMS[r].read <= level && (r !== "complaints" || A.TYPES[type].complaints) && (r !== "requests" || A.mayConfirm(type, level)));
  A.mayConfirm = (type, level) => !!A.TYPES[type].confirm && level >= A.TYPES[type].confirm;
  A.levelName = (type, level) => (level === 1.5 ? A.TYPES[type].helper : A.TYPES[type].levels[level - 1]);
  A.levelList = (type) => [1, ...(A.TYPES[type].helper ? [1.5] : []), 2, 3];
  A.mayWrite = (room, level) => level >= A.ROOMS[room].write;
  A.roomName = (type, room) => (room === "staff" ? A.TYPES[type].staff : A.ROOMS[room].name);
  A.seesItem = (item, level, me) => A.ROOMS[item.room].read <= level && (item.room !== "complaints" || level >= 2 || item.by === me);

  // Way 1: a university address, which already proves who someone is. Way 2: a request that an advisor, warden or wing
  // counsellor approves. Either way a person comes in as a member; a higher level is only ever given by someone above.
  A.uniEmail = (v) => { const e = String(v || "").trim().toLowerCase(); return /^[a-z0-9][a-z0-9._-]{1,40}@(gbpuat\.ac\.in|gbpuat-tech\.ac\.in)$/.test(e) ? e : ""; };
  A.isIn = (me, requests) => !!me && (!!me.email || requests.some((r) => r.mine && r.state === "approved"));

  A.COLLEGES = ["Agriculture", "Agribusiness Management", "Basic Sciences & Humanities", "Community Science", "Fisheries", "Post Graduate Studies", "Technology", "Veterinary & Animal Sciences"];
  const T = A.text;
  A.cleanMe = (m) => {
    if (!m || typeof m !== "object") return null;
    const year = (v) => { const n = A.num(v, 1960, 2100); return n ? Math.round(n) : null; };
    const me = { name: T(m.name, 60), email: A.uniEmail(m.email), college: A.COLLEGES.includes(m.college) ? m.college : "", programme: T(m.programme, 60), from: year(m.from), to: year(m.to), department: T(m.department, 80), lab: T(m.lab, 80), hostel: T(m.hostel, 60), societies: (Array.isArray(m.societies) ? m.societies : String(m.societies || "").split("\n")).map((s) => T(s, 60)).filter(Boolean).slice(0, 12) };
    return me.name ? me : null;
  };
  // "The system knows where to put me": the groups that follow from what a person registered.
  A.groupsFor = (me) => {
    const g = [];
    if (me.programme) g.push(["class", me.programme + (me.from && me.to ? ` ${me.from}–${String(me.to).slice(2)}` : "")]);
    if (me.department) g.push(["department", me.department]);
    if (me.lab) g.push(["lab", me.lab]);
    if (me.college) g.push(["college", "College of " + me.college]);
    if (me.hostel) g.push(["hostel", me.hostel]);
    for (const s of me.societies) g.push(["society", s]);
    return g.map(([type, name]) => ({ type, name }));
  };
  const key = (g) => g.type + "|" + g.name.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g, "");
  A.missingGroups = (me, have) => { const k = new Set(have.map(key)); return A.groupsFor(me).filter((g) => !k.has(key(g)) && k.add(key(g))); };

  A.STATES = { todo: "To do", doing: "Doing", done: "Done" };
  A.nextState = (s) => ({ todo: "doing", doing: "done", done: "todo" })[s];
  A.dueTasks = (tasks, day) => tasks.filter((t) => t.state !== "done" && t.due && t.due <= day);
  A.presence = (rolls) => { const by = new Map(); for (const r of rolls) for (const n of r.names) { const x = by.get(n) || { name: n, here: 0, of: 0 }; x.of++; if (r.present.includes(n)) x.here++; by.set(n, x); } return [...by.values()].sort((a, b) => a.name.localeCompare(b.name)); };
})();
