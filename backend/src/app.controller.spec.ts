import { AppController } from "./app.controller";

describe("AppController", () => {
  it("returns API health", () => {
    const controller = new AppController();

    expect(controller.health()).toEqual({ status: "ok" });
  });
});
