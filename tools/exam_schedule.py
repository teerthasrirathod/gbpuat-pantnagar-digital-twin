#!/usr/bin/env python3
"""Makes campus/app/exams.js from the university's final examination schedule.

    pdftotext -layout schedule.pdf schedule.txt
    python3 tools/exam_schedule.py schedule.txt "2026-27, I Sem" https://gbpuat.ac.in/...pdf > campus/app/exams.js

Keeps the course code, course name, date and meeting only. Student IDs, rooms and teachers are left out on purpose:
an ID search would let anyone find where a student will be. The room has to be read in the official PDF.
Stops if any room row disagrees with the date of its course.
"""
import collections, json, re, sys

HEAD = re.compile(r"^\s*(\d{1,2}-[A-Z][a-z]{2}-\d{4})\s+Meeting (I{1,2}) \(([^)]*)\)\s*$")
# A course row starts in the first column with its code and ends with the number of students.
COURSE = re.compile(r"^([A-Z]{2}\S*(?: \d\S*)?)\s+(\S.*?)\s{3,}\S.*?\s(\d{1,4})\s*$")
ROOM = re.compile(r"\s(\d{1,3})\s{3,}(\d{1,2}-[A-Z][a-z]{2}-\d{4})\s+[A-Z]\s")
MONTH = {m: i + 1 for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split())}


def iso(d):
    a, b, c = d.split("-")
    return f"{c}-{MONTH[b]:02d}-{int(a):02d}"


def parse(text):
    slot, course, times, seats, printed = None, None, {}, collections.Counter(), collections.Counter()
    found = collections.OrderedDict()
    lines = text.replace("\f", "\n").split("\n")
    section = set()  # codes since the last printed "Total Course", one total per college
    for i, line in enumerate(lines):
        if line.startswith("Invigilation only"):
            break  # the remaining pages are for teachers
        m = re.search(r"Total Course\s+(\d+)", line)
        if m:
            if int(m[1]) != len(section):
                sys.exit(f"line {i + 1}: the schedule says {m[1]} courses, read {len(section)}")
            section = set()
            continue
        m = HEAD.match(line)
        if m:
            slot, course = (iso(m[1]), len(m[2])), None
            times[len(m[2])] = m[3]
            continue
        m = COURSE.match(line)
        if m:
            if not slot:
                sys.exit(f"line {i + 1}: course before any meeting")
            code, name = m[1], m[2].strip()
            # Lines before the first room can carry the rest of a long code (first column) or name (about column 22).
            for nxt in lines[i + 1 : i + 6]:
                if ROOM.search(nxt) or HEAD.match(nxt) or COURSE.match(nxt) or "P.T.O" in nxt or not nxt.strip():
                    break
                more = re.match(r"^(\S{1,16}(?: \d+)?)?(?:\s+(\S.*?))?(?:\s{3,}|\s*$)", nxt)
                if more[1]:
                    code += more[1]
                if more[2] and 14 <= more.start(2) <= 26:
                    name += " " + more[2].strip()
            course = (re.sub(r"[\s-]|\.+$", "", code), slot)
            found.setdefault(course, name)
            printed[course] += int(m[3])
            section.add(course[0])
            continue
        m = ROOM.search(line)
        if m:
            if not course or iso(m[2]) != course[1][0]:
                sys.exit(f"line {i + 1}: room dated {m[2]} under {course}")
            seats[course] += int(m[1])
    return found, times, seats, printed


if __name__ == "__main__":
    found, times, seats, printed = parse(open(sys.argv[1], encoding="utf8").read())
    bad = [c for c in found if printed[c] != seats[c]]
    print(f"{len(found)} course sittings, {len({c for c, _ in found})} codes; student totals differ for {len(bad)}: {bad[:6]}", file=sys.stderr)
    rows = sorted([code, name, d, m] for (code, (d, m)), name in found.items())
    data = {"title": sys.argv[2], "source": sys.argv[3], "times": times, "rows": rows}
    print("window.CAMPUS_EXAMS=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";")
