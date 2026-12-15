import { describe, expect, it } from "vitest";
import { formatTaka, isMonthStr, monthBounds, parseTaka, shiftMonth } from "@/lib/money-rules";
import { compareJobs, jobStats, sortJobs, type JobStatRow, countdownLabel, daysUntil, jobCode, urgencyOf } from "@/lib/job-meta";

describe("formatTaka (amounts are stored in poisha)", () => {
  it("uses Bangladeshi digit grouping", () => {
    expect(formatTaka(12_500_000)).toBe("৳1,25,000");
  });

  it("shows poisha only when there are some", () => {
    expect(formatTaka(25_000)).toBe("৳250");
    expect(formatTaka(12_345)).toBe("৳123.45");
  });

  it("marks negatives, and positives when asked", () => {
    expect(formatTaka(-25_000)).toBe("−৳250");
    expect(formatTaka(5_000, { sign: true })).toBe("+৳50");
  });

  it("shortens big amounts to k and lakh", () => {
    expect(formatTaka(1_500_000, { compact: true })).toBe("৳15k");
    expect(formatTaka(25_000_000, { compact: true })).toBe("৳2.5L");
  });
});

describe("parseTaka", () => {
  it("reads typed amounts into poisha", () => {
    expect(parseTaka("1,250.50")).toBe(125_050);
    expect(parseTaka("৳ 1250")).toBe(125_000);
  });

  it("rejects zero, extra decimals and words", () => {
    expect(parseTaka("0")).toBeNull();
    expect(parseTaka("12.345")).toBeNull();
    expect(parseTaka("abc")).toBeNull();
  });
});

describe("months", () => {
  it("finds a month's first day and the next month's", () => {
    expect(monthBounds("2026-12")).toEqual({ first: "2026-12-01", next: "2027-01-01" });
  });

  it("moves between months across years", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
  });

  it("only accepts yyyy-MM months", () => {
    expect(isMonthStr("2026-12")).toBe(true);
    expect(isMonthStr("2026-13")).toBe(false);
  });
});

describe("job helpers", () => {
  it("formats job codes", () => {
    expect(jobCode(12)).toBe("Job#12");
  });

  it("counts down to exams", () => {
    expect(daysUntil("2026-12-13", "2026-12-10")).toBe(3);
    expect(countdownLabel(0)).toBe("Today");
    expect(countdownLabel(1)).toBe("Tomorrow");
    expect(countdownLabel(5)).toBe("in 5 days");
  });

  it("colors exams by how close they are", () => {
    expect(urgencyOf(3)).toBe("now");
    expect(urgencyOf(4)).toBe("soon");
    expect(urgencyOf(15)).toBe("later");
  });
});

describe("compareJobs", () => {
  const job = (id: string, apply_date: string, exam_date: string | null = null, result: string | null = null) => ({
    id,
    apply_date,
    exam_date,
    result,
    created_at: `${apply_date}T00:00:00Z`,
  });

  it("puts exam dates first, then earliest applications, then failed jobs", () => {
    const jobs = [
      job("late-apply", "2026-11-20"),
      job("failed-old", "2026-01-01", "2026-12-20", "fail"),
      job("exam-later", "2026-10-01", "2026-12-30"),
      job("early-apply", "2026-09-01"),
      job("exam-soon", "2026-11-01", "2026-12-12"),
      job("exam-past", "2026-08-01", "2026-11-15"),
      job("failed-new", "2026-06-01", null, "fail"),
      job("passed", "2026-07-01", null, "pass"),
    ];
    const order = [...jobs].sort((a, b) => compareJobs(a, b, "2026-12-10")).map((j) => j.id);
    expect(order).toEqual(["exam-soon", "exam-later", "exam-past", "passed", "early-apply", "late-apply", "failed-old", "failed-new"]);
  });
});

describe("sortJobs", () => {
  const job = (id: string, apply_date: string, exam_date: string | null = null) => ({ id, apply_date, exam_date, result: null, created_at: `${apply_date}T00:00:00Z` });
  const jobs = [job("b", "2026-05-01", "2026-12-20"), job("a", "2026-03-01"), job("c", "2026-08-01", "2026-12-16")];

  it("orders by apply date either way, or exam dates first", () => {
    expect(sortJobs(jobs, "asc", "2026-12-14").map((j) => j.id)).toEqual(["a", "b", "c"]);
    expect(sortJobs(jobs, "", "2026-12-14").map((j) => j.id)).toEqual(["c", "b", "a"]);
    expect(sortJobs(jobs, "exam", "2026-12-14").map((j) => j.id)).toEqual(["c", "b", "a"]);
  });
});

describe("jobStats", () => {
  const row = (o: Partial<JobStatRow>): JobStatRow => ({ status: "preli", result: null, grade: 9, organization: "Bangladesh Bank", apply_date: "2026-11-01", exam_date: null, ...o });
  const stats = jobStats(
    [
      row({ result: "fail" }),
      row({ status: "written", result: "fail", organization: "bangladesh bank " }),
      row({ status: "viva", result: "pass", grade: 10, organization: "PSC" }),
      row({ status: "not_appeared", grade: null, apply_date: "2025-01-10" }),
      row({ status: "written", exam_date: "2026-12-20", apply_date: "2026-12-02" }),
    ],
    "2026-12-15",
  );

  it("counts results and the success rate", () => {
    expect(stats).toMatchObject({ total: 5, pending: 1, passed: 1, failed: 2, notAppeared: 1, upcomingExams: 1, examsThisMonth: 1 });
    expect(stats.successRate).toBeCloseTo(1 / 3);
  });

  it("counts where jobs failed and how far they got", () => {
    expect(stats.failedAt.map((f) => f.count)).toEqual([1, 1, 0, 0]);
    expect(stats.reached.map((f) => f.count)).toEqual([4, 3, 1, 1]);
  });

  it("groups by month, grade and organization", () => {
    expect(stats.perMonth.at(-1)).toEqual({ month: "2026-12", count: 1 });
    expect(stats.perMonth.at(-2)).toEqual({ month: "2026-11", count: 3 });
    expect(stats.perMonth).toHaveLength(12);
    expect(stats.byGrade.map((g) => g.grade)).toEqual(["Grade 9", "Grade 10", "No grade"]);
    expect(stats.topOrganizations[0]).toMatchObject({ total: 4, failed: 2 });
  });
});
