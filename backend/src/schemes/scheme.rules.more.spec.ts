import { findClash, MeetingTime } from "./scheme.rules";

describe("Scheme clash rules", () => {
  it("does not clash on different days", () => {
    const first: MeetingTime = {
      id: "1", className: "A", day: "SENIN", startMin: 420, endMin: 570,
      courseId: "course-1", courseName: "One",
    };
    const second: MeetingTime = {
      id: "2", className: "B", day: "SELASA", startMin: 420, endMin: 570,
      courseId: "course-2", courseName: "Two",
    };
    expect(findClash([first, second])).toBeNull();
  });
});
