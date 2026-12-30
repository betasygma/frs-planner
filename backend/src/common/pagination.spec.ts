import "reflect-metadata";
import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";
import { PageQueryDto, pageArgs, paginated } from "./pagination";

const parse = (input: object) => plainToInstance(PageQueryDto, input);

describe("pagination", () => {
  it("defaults to page 1 with 20 items", () => {
    expect(pageArgs(parse({}))).toEqual({ skip: 0, take: 20 });
  });

  it("converts query strings and computes meta", () => {
    const query = parse({ page: "3", limit: "10" });
    expect(validateSync(query)).toEqual([]);
    expect(pageArgs(query)).toEqual({ skip: 20, take: 10 });
    expect(paginated(["a"], 21, query).meta).toEqual({ page: 3, limit: 10, total: 21, totalPages: 3 });
  });

  it.each([{ page: "0" }, { page: "x" }, { limit: "101" }, { limit: "1.5" }])("rejects %o", (input) => {
    expect(validateSync(parse(input))).not.toEqual([]);
  });
});
