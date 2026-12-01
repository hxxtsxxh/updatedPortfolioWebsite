"use client";

import { useEffect, useRef, useState } from "react";
import { BrowserFrame, Walkthrough } from "./Frames";

/**
 * Two sample syllabi (made up for this walkthrough, not real courses) and what Syllabi.dev
 * extracts from them. In the app, Gemini reads the uploaded PDF, DOCX or image; here the
 * extraction of these two samples is shown step by step.
 */
interface Item {
  kind: "Assignment" | "Exam" | "Quiz" | "Project";
  title: string;
  due: string; // ISO date
}
interface Course {
  code: string;
  name: string;
  color: string;
  file: string;
  instructor: string;
  hours: string;
  grading: string;
  items: Item[];
  /** The sample document, with the extracted fields marked by [[field|text]]. */
  doc: string[];
}
const COURSES: Course[] = [
  {
    code: "DSA 2110",
    name: "Data Structures and Algorithms",
    color: "#8b5cf6",
    file: "DSA-2110-syllabus.pdf",
    instructor: "Dr. A. Rivera",
    hours: "Tue and Thu, 2:00 to 3:30 PM",
    grading: "Homework 30%, Quizzes 10%, Project 20%, Midterm 15%, Final 25%",
    items: [
      { kind: "Assignment", title: "Homework 1: Linked lists", due: "2027-01-29" },
      { kind: "Quiz", title: "Quiz 1: Big-O", due: "2027-02-03" },
      { kind: "Assignment", title: "Homework 2: Trees and heaps", due: "2027-02-12" },
      { kind: "Exam", title: "Midterm exam", due: "2027-02-24" },
      { kind: "Project", title: "Project: Route planner", due: "2027-03-12" },
    ],
    doc: [
      "[[course|DSA 2110: Data Structures and Algorithms]]",
      "Spring 2027 · SAMPLE SYLLABUS",
      "Instructor: [[instructor|Dr. A. Rivera]]   Office hours: [[hours|Tue and Thu, 2:00 to 3:30 PM]]",
      "Grading: [[grading|Homework 30%, Quizzes 10%, Project 20%, Midterm 15%, Final 25%]]",
      "Schedule",
      "Week 2  Linked lists. [[due|Homework 1 due Friday, January 29]]",
      "Week 3  Asymptotic analysis. [[due|Quiz 1 in class, Wednesday, February 3]]",
      "Week 5  Trees and heaps. [[due|Homework 2 due February 12]]",
      "Week 7  Review. [[due|Midterm exam: Wednesday, February 24]]",
      "Week 9  Graphs. [[due|Route planner project due March 12]]",
      "Late work: 10% off per day, up to three days.",
    ],
  },
  {
    code: "LIN 2551",
    name: "Linear Algebra",
    color: "#ec4899",
    file: "LIN-2551-syllabus.docx",
    instructor: "Prof. M. Chen",
    hours: "Mon, 10:00 to 11:30 AM",
    grading: "Problem sets 40%, Exams 60%",
    items: [
      { kind: "Assignment", title: "Problem set 1", due: "2027-01-28" },
      { kind: "Assignment", title: "Problem set 2", due: "2027-02-11" },
      { kind: "Exam", title: "Exam 1", due: "2027-02-17" },
      { kind: "Assignment", title: "Problem set 3", due: "2027-03-04" },
    ],
    doc: [
      "[[course|LIN 2551: Linear Algebra]]",
      "Spring 2027 · SAMPLE SYLLABUS",
      "Instructor: [[instructor|Prof. M. Chen]]   Office hours: [[hours|Mon, 10:00 to 11:30 AM]]",
      "Grading: [[grading|Problem sets 40%, Exams 60%]]",
      "Problem sets are due Thursdays at 11:59 PM:",
      "[[due|PS1, January 28]] · [[due|PS2, February 11]] · [[due|PS3, March 4]]",
      "[[due|Exam 1 is Wednesday, February 17]], in class.",
      "Bring a calculator to exams; no notes.",
    ],
  },
];
const TODAY = "2027-01-25";
const FIELDS = ["course", "instructor", "hours", "grading", "due"] as const;
const FIELD_LABEL: Record<(typeof FIELDS)[number], string> = { course: "Course", instructor: "Instructor", hours: "Office hours", grading: "Grading", due: "Deadlines" };

const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const fmt = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const rel = (d: string) => {
  const n = days(TODAY, d);
  return n < 0 ? "done" : n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`;
};

/** A real iCalendar file for the extracted deadlines (imports into Google, Outlook and Apple Calendar). */
function ics(courses: Course[]) {
  const ymd = (d: string) => d.replace(/-/g, "");
  const next = (d: string) => new Date(Date.parse(d + "T00:00:00Z") + 86400000).toISOString().slice(0, 10).replace(/-/g, "");
  const ev = courses.flatMap((c) =>
    c.items.map((it, i) =>
      ["BEGIN:VEVENT", `UID:${c.code.replace(/\s/g, "")}-${i}@syllabi-walkthrough`, `DTSTAMP:20270125T120000Z`, `DTSTART;VALUE=DATE:${ymd(it.due)}`, `DTEND;VALUE=DATE:${next(it.due)}`, `SUMMARY:${c.code}: ${it.title}`, `DESCRIPTION:${it.kind} (sample syllabus\\, Syllabi.dev walkthrough)`, "END:VEVENT"].join("\r\n"),
    ),
  );
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Syllabi.dev walkthrough//EN", "CALSCALE:GREGORIAN", ...ev, "END:VCALENDAR", ""].join("\r\n");
}

function Doc({ c, found }: { c: Course; found: number }) {
  return (
    <div className="sy__doc" aria-label={`${c.file}, a sample syllabus`}>
      {c.doc.map((line, i) => (
        <p key={i}>
          {line.split(/(\[\[[a-z]+\|[^\]]+\]\])/).map((part, j) => {
            const m = part.match(/^\[\[([a-z]+)\|(.+)\]\]$/);
            if (!m) return part;
            const idx = FIELDS.indexOf(m[1] as (typeof FIELDS)[number]);
            return (
              <mark key={j} className={idx < found ? "is-found" : undefined}>
                {m[2]}
              </mark>
            );
          })}
        </p>
      ))}
    </div>
  );
}

const STEPS = ["Upload syllabi", "Read them", "See every deadline", "Calendar", "Export"];

export default function SyllabiWalkthrough() {
  const [chosen, setChosen] = useState<string[]>([COURSES[0]!.code]);
  const [step, setStep] = useState(0);
  const [found, setFound] = useState(0);
  const [filter, setFilter] = useState<"all" | Item["kind"]>("all");
  const [month, setMonth] = useState(1); // 0 Jan, 1 Feb, 2 Mar 2027
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const courses = COURSES.filter((c) => chosen.includes(c.code));
  const all = courses.flatMap((c) => c.items.map((it) => ({ ...it, c }))).sort((a, b) => a.due.localeCompare(b.due));

  const read = () => {
    setStep(1);
    setFound(0);
    const calm = document.documentElement.dataset.calm === "1";
    FIELDS.forEach((_, i) => timers.current.push(window.setTimeout(() => setFound(i + 1), calm ? 0 : 500 + i * 650)));
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([ics(courses)], { type: "text/calendar" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "syllabi-walkthrough.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 3000);
  };
  const restart = () => {
    timers.current.forEach(clearTimeout);
    setStep(0);
    setFound(0);
    setChosen([COURSES[0]!.code]);
  };

  // Calendar month grid (Sunday first).
  const first = new Date(Date.UTC(2027, month, 1));
  const lead = first.getUTCDay();
  const len = new Date(Date.UTC(2027, month + 1, 0)).getUTCDate();
  const cells = Array.from({ length: Math.ceil((lead + len) / 7) * 7 }, (_, i) => i - lead + 1);
  const iso = (d: number) => `2027-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

  const page = (
    <div className="sy">
      <div className="sy__top">
        <span className="sy__logo">syllabi.dev</span>
        <span className="sy__tabs">
          {["Upload", "Dashboard", "Calendar"].map((t, i) => (
            <span key={t} className={(i === 0 && step <= 1) || (i === 1 && step === 2) || (i === 2 && step >= 3) ? "is-on" : undefined}>
              {t}
            </span>
          ))}
        </span>
      </div>

      {step === 0 && (
        <div className="sy__upload">
          <h3>Upload your syllabi</h3>
          <p className="sy__muted">PDF, DOCX or an image. Pick one or both sample files.</p>
          <div className="sy__files" role="group" aria-label="Sample files">
            {COURSES.map((c) => (
              <button key={c.code} type="button" aria-pressed={chosen.includes(c.code)} onClick={() => setChosen((x) => (x.includes(c.code) ? (x.length > 1 ? x.filter((y) => y !== c.code) : x) : [...x, c.code]))}>
                <span className="sy__file-ic" style={{ background: c.color }}>
                  {c.file.split(".").pop()}
                </span>
                <span>
                  <strong>{c.file}</strong>
                  <small>
                    {c.code}: {c.name} (sample)
                  </small>
                </span>
              </button>
            ))}
          </div>
          <button type="button" className="sy__go" onClick={read}>
            Upload {chosen.length} {chosen.length === 1 ? "file" : "files"}
          </button>
        </div>
      )}

      {step === 1 && (
        <div className="sy__read">
          <Doc c={courses[0]!} found={found} />
          <div className="sy__fields">
            <p className="sy__h">{found < FIELDS.length ? "Reading…" : "Found"}</p>
            <ul>
              {FIELDS.slice(0, found).map((f) => (
                <li key={f}>
                  <span>{FIELD_LABEL[f]}</span>
                  <strong>
                    {f === "course"
                      ? `${courses[0]!.code}: ${courses[0]!.name}`
                      : f === "due"
                        ? `${all.length} across ${courses.length} ${courses.length === 1 ? "course" : "courses"}`
                        : courses[0]![f]}
                  </strong>
                </li>
              ))}
            </ul>
            {found >= FIELDS.length && (
              <button type="button" className="sy__go" onClick={() => setStep(2)}>
                Open the dashboard
              </button>
            )}
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="sy__dash">
          <div className="sy__courses">
            {courses.map((c) => (
              <div key={c.code} className="sy__course">
                <span className="sy__badge" style={{ background: c.color }}>
                  {c.code.split(" ")[0]}
                </span>
                <span>
                  <strong>{c.code}</strong>
                  <small>{c.name}</small>
                </span>
                <span className="sy__count">{c.items.length} items</span>
              </div>
            ))}
          </div>
          <div className="sy__filter" role="group" aria-label="Show">
            {(["all", "Assignment", "Exam", "Quiz", "Project"] as const).map((f) => (
              <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {f === "all" ? "Everything" : `${f}s`}
              </button>
            ))}
          </div>
          <ul className="sy__items">
            {all
              .filter((it) => filter === "all" || it.kind === filter)
              .map((it) => (
                <li key={it.c.code + it.title}>
                  <i style={{ background: it.c.color }} />
                  <span>
                    <strong>{it.title}</strong>
                    <small>
                      {it.c.code} · {it.kind}
                    </small>
                  </span>
                  <span className={days(TODAY, it.due) <= 4 ? "sy__soon" : "sy__when"}>
                    {fmt(it.due)} <small>{rel(it.due)}</small>
                  </span>
                </li>
              ))}
          </ul>
          <button type="button" className="sy__go" onClick={() => setStep(3)}>
            View the calendar
          </button>
        </div>
      )}

      {step >= 3 && (
        <div className="sy__cal">
          <div className="sy__calbar">
            <button type="button" onClick={() => setMonth((m) => Math.max(0, m - 1))} disabled={month === 0} aria-label="Previous month">
              ‹
            </button>
            <strong>{first.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}</strong>
            <button type="button" onClick={() => setMonth((m) => Math.min(2, m + 1))} disabled={month === 2} aria-label="Next month">
              ›
            </button>
          </div>
          <div className="sy__grid" role="grid" aria-label="Deadlines this month">
            {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
              <span key={i} className="sy__dow" role="columnheader">
                {d}
              </span>
            ))}
            {cells.map((d, i) => {
              const items = d >= 1 && d <= len ? all.filter((it) => it.due === iso(d)) : [];
              return (
                <span key={i} role="gridcell" className={`sy__day${d < 1 || d > len ? " is-out" : ""}${iso(d) === TODAY ? " is-today" : ""}`}>
                  {d >= 1 && d <= len ? <em>{d}</em> : null}
                  {items.map((it) => (
                    <b key={it.title} style={{ background: it.c.color }} title={`${it.c.code}: ${it.title}`}>
                      {it.title.split(":")[0]}
                    </b>
                  ))}
                </span>
              );
            })}
          </div>
          {step === 3 ? (
            <button type="button" className="sy__go" onClick={() => setStep(4)}>
              Export to my calendar
            </button>
          ) : (
            <div className="sy__export">
              <button type="button" className="sy__go" onClick={download}>
                Download .ics ({all.length} events)
              </button>
              <p className="sy__muted">The app also exports straight to Google Calendar and Outlook, and Pro keeps a calendar subscription in sync as syllabi change.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );

  const explain = [
    <p key={0}>
      Syllabi.dev takes syllabi as PDFs, Word files or photos. These two are samples written for this walkthrough. Choose one or both: the dashboard combines every course.
    </p>,
    <p key={1}>
      In the app, Gemini reads the file and returns structured fields: course, instructor, office hours, grading and every dated item. Each highlight on the page is where a field was found.
    </p>,
    <p key={2}>All courses in one list, sorted by date, with what&rsquo;s due soon marked. In this walkthrough, today is Monday, January 25, 2027.</p>,
    <p key={3}>The same deadlines on a calendar, coloured by course. Step through the months.</p>,
    <p key={4}>
      The download is a real iCalendar file built from these deadlines: import it into Google Calendar, Outlook or Apple Calendar and they appear as all-day events.
    </p>,
  ][step];

  return (
    <Walkthrough
      title="Try it: a syllabus becomes a calendar"
      intro="Upload a syllabus, watch what Syllabi.dev pulls out of it, and take the deadlines to your calendar."
      steps={STEPS}
      step={step}
      onStep={(i) => (i === 0 ? restart() : setStep(i))}
      device={
        <BrowserFrame address="syllabi.dev" label="Syllabi.dev web app">
          {page}
        </BrowserFrame>
      }
      explain={explain}
      note="The two syllabi are samples made for this walkthrough, not real courses. The real app reads yours with Gemini; sign in at syllabi.dev to try it."
      onRestart={restart}
    />
  );
}
