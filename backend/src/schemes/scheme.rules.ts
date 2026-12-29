export interface MeetingTime {
  id: string;
  className: string;
  day: string;
  startMin: number;
  endMin: number;
  courseId: string;
  courseName: string;
  deleted?: boolean;
}

export function meetingsOverlap(first: MeetingTime, second: MeetingTime): boolean {
  return first.day === second.day && first.startMin < second.endMin && second.startMin < first.endMin;
}

export function findClash(items: MeetingTime[]): MeetingTime | null {
  for (let firstIndex = 0; firstIndex < items.length; firstIndex += 1) {
    for (let secondIndex = firstIndex + 1; secondIndex < items.length; secondIndex += 1) {
      if (meetingsOverlap(items[firstIndex], items[secondIndex])) {
        return items[secondIndex];
      }
    }
  }
  return null;
}

/** Kelas tersimpan yang ditabrak oleh kelas baru. */
export function findClashWith(existing: MeetingTime[], added: MeetingTime[]): MeetingTime | null {
  return existing.find((item) => added.some((candidate) => meetingsOverlap(item, candidate))) ?? null;
}
