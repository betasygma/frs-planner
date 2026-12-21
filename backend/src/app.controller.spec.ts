import { AppController } from "./app.controller";

describe("AppController", () => {
  it("returns healthy status for public and admin health checks", () => {
    const controller = new AppController();

    expect(controller.health()).toEqual({ status: "ok" });
    expect(controller.adminHealth()).toEqual({ status: "ok" });
  });
});
