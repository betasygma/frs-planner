import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";
import { OfferingQueryDto } from "./dto";

describe("OfferingQueryDto", () => {
  it("transforms numeric pagination and semester filters and boolean eligibility", () => {
    const dto = plainToInstance(OfferingQueryDto, {
      page: "2",
      limit: "40",
      semester: "4",
      onlyEligible: "true",
    });

    expect(dto.page).toBe(2);
    expect(dto.limit).toBe(40);
    expect(dto.semester).toBe(4);
    expect(dto.onlyEligible).toBe(true);
    expect(validateSync(dto)).toHaveLength(0);
  });

  it("transforms values other than the literal true to false", () => {
    const dto = plainToInstance(OfferingQueryDto, { onlyEligible: "false" });
    expect(dto.onlyEligible).toBe(false);
  });
});
