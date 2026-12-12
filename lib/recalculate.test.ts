import { describe, expect, it } from "vitest";
import { formatGPA } from "./calculator";
import { computeLaterSemesterCgpaUpdates } from "./recalculate";

describe("recalculate later semesters", () => {
  it("recalculates Y1S2 CGPA when a grade in Y1S1 changes", () => {
    // Initial: Y1S1 QP=35, CU=9 (GPA=3.88); Y1S2 QP=27, CU=6 (GPA=4.50, CGPA=4.13)
    // Suppose a grade in Y1S1 improves so Y1S1 becomes QP=41, CU=9 (GPA=4.55)
    const updates = computeLaterSemesterCgpaUpdates(
      [
        {
          id: "rec-y1s1",
          yearLevel: 1,
          semester: 1,
          totalQualityPoints: 41,
          totalCreditUnits: 9,
          cgpa: 4.55,
        },
        {
          id: "rec-y1s2",
          yearLevel: 1,
          semester: 2,
          totalQualityPoints: 27,
          totalCreditUnits: 6,
          cgpa: 4.13, // stale 4.13 from before Y1S1 update
        },
      ],
      { yearLevel: 1, semester: 1 },
    );

    expect(updates).toHaveLength(1);
    expect(updates[0].id).toBe("rec-y1s2");
    expect(updates[0].previousCgpa).toBe(4.13);
    // New CGPA = (41 + 27) / (9 + 6) = 68 / 15 = 4.5333... -> 4.53
    expect(updates[0].newCgpa).toBe(4.53);
    expect(formatGPA(updates[0].newCgpa)).toBe("4.53");
  });

  it("recalculates Y1S2 CGPA after Y1S1 is deleted", () => {
    // Only Y1S2 remains after deleting Y1S1
    const updates = computeLaterSemesterCgpaUpdates(
      [
        {
          id: "rec-y1s2",
          yearLevel: 1,
          semester: 2,
          totalQualityPoints: 27,
          totalCreditUnits: 6,
          cgpa: 62 / 15, // stale 4.13 before deletion
        },
      ],
      { yearLevel: 1, semester: 1 },
    );

    expect(updates).toHaveLength(1);
    expect(updates[0].id).toBe("rec-y1s2");
    expect(updates[0].newCgpa).toBe(27 / 6);
    expect(formatGPA(updates[0].newCgpa)).toBe("4.50");
  });

  it("recalculates all subsequent semesters chronologically even when input is unsorted", () => {
    const updates = computeLaterSemesterCgpaUpdates(
      [
        {
          id: "rec-y2s1",
          yearLevel: 2,
          semester: 1,
          totalQualityPoints: 20,
          totalCreditUnits: 5,
          cgpa: 0,
        },
        {
          id: "rec-y1s2",
          yearLevel: 1,
          semester: 2,
          totalQualityPoints: 27,
          totalCreditUnits: 6,
          cgpa: 0,
        },
        {
          id: "rec-y1s1",
          yearLevel: 1,
          semester: 1,
          totalQualityPoints: 35,
          totalCreditUnits: 9,
          cgpa: 35 / 9,
        },
      ],
      { yearLevel: 1, semester: 1 },
    );

    expect(updates.map((u) => u.id)).toEqual(["rec-y1s2", "rec-y2s1"]);
    expect(updates[0].newCgpa).toBe(4.13);
    expect(updates[1].newCgpa).toBe(4.1);
  });
});
