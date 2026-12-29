import { DiscussionService } from "./discussion.service";

const thread = {
  id: "1", course: {}, lecturerKey: "",
  comments: [{ id: "c", body: "asli", hiddenAt: new Date(), hiddenReason: "spam", deletedAt: null, author: { id: "penulis" }, attachments: [] }],
};
const reasonFor = async (sub: string, role: "STUDENT" | "ADMIN") => {
  const prisma = { thread: { findUnique: jest.fn().mockResolvedValue(thread) } };
  const result = await new DiscussionService(prisma as never).getThread("1", { sub, role });
  return result.comments[0].hiddenReason;
};

describe("DiscussionService", () => {
  it("sends the hidden reason only to admins and the author", async () => {
    expect(await reasonFor("orang-lain", "STUDENT")).toBeNull();
    expect(await reasonFor("penulis", "STUDENT")).toBe("spam");
    expect(await reasonFor("admin", "ADMIN")).toBe("spam");
  });

  it("lists lecturers so parallel threads can be told apart", async () => {
    const lecturer = { id: "l1", code: "AB", name: "Dosen" };
    const prisma = {
      lecturer: { findMany: jest.fn().mockResolvedValue([lecturer]) },
      thread: { findMany: jest.fn().mockResolvedValue([{ id: "1", course: {}, lecturerKey: "l1", createdAt: new Date(), comments: [] }]) },
    };
    const result = await new DiscussionService(prisma as never).findThreads(undefined, 1, 20);
    expect(result.data[0].lecturers).toEqual([lecturer]);
  });

  it("looks up a thread without creating one", async () => {
    const findUnique = jest.fn().mockResolvedValueOnce({ id: "1" }).mockResolvedValueOnce(null);
    const service = new DiscussionService({ thread: { findUnique } } as never);

    expect(await service.findThreadId("course", ["b", "a"])).toEqual({ id: "1" });
    expect(findUnique).toHaveBeenCalledWith({ where: { courseId_lecturerKey: { courseId: "course", lecturerKey: "a+b" } }, select: { id: true } });
    expect(await service.findThreadId("course", ["a"])).toEqual({ id: null });
  });
});
