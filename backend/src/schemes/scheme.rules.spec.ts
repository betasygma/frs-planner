import { findClash, MeetingTime, meetingsOverlap } from "./scheme.rules";

function meeting(overrides: Partial<MeetingTime> = {}): MeetingTime {
  return {
    id: "offering-1",
    className: "A",
    day: "SENIN",
    startMin: 420,
    endMin: 570,
    courseId: "course-1",
    courseName: "Course One",
    ...overrides,
  };
}

describe("Scheme clash rules", () => {
  it("detects overlapping meetings", () => {
    expect(meetingsOverlap(
      meeting({ startMin: 420, endMin: 570 }),
      meeting({ id: "offering-2", startMin: 540, endMin: 690 }),
    )).toBe(true);
  });

  it("allows touching meetings", () => {
    expect(meetingsOverlap(
      meeting({ startMin: 420, endMin: 570 }),
      meeting({ id: "offering-2", startMin: 570, endMin: 720 }),
    )).toBe(false);
  });

  it("names the clashing class", () => {
    const clash = findClash([
      meeting(),
      meeting({ id: "offering-2", className: "B", courseName: "Course Two", courseId: "course-2", startMin: 540 }),
    ]);

    expect(clash?.className).toBe("B");
  });
});
