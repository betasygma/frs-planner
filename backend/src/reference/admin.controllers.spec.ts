import { CourseController } from "../courses/course.controller";
import { LecturerController, TermController } from "./reference.controller";

const serviceWith = (...methods: string[]) => Object.fromEntries(methods.map((method) => [method, jest.fn()]));

describe("admin reference controllers", () => {
  it("delegates course and lecturer requests with numeric paging", () => {
    for (const Controller of [CourseController, LecturerController]) {
      const service = serviceWith("findAll", "create", "update", "remove");
      const controller = new Controller(service as never);

      controller.findAll("a", "2", "5");
      controller.findAll();
      controller.create({} as never);
      controller.update("id", {} as never);
      controller.remove("id");

      expect(service.findAll).toHaveBeenNthCalledWith(1, "a", 2, 5);
      expect(service.findAll).toHaveBeenNthCalledWith(2, "", 1, 20);
      expect(service.update).toHaveBeenCalledWith("id", {});
      expect(service.remove).toHaveBeenCalledWith("id");
    }
  });

  it("delegates term requests", () => {
    const service = serviceWith("create", "update", "activate", "remove");
    const controller = new TermController(service as never);

    controller.create({} as never);
    controller.update("id", {} as never);
    controller.activate("id");
    controller.remove("id");

    expect(service.activate).toHaveBeenCalledWith("id");
    expect(service.remove).toHaveBeenCalledWith("id");
  });
});
