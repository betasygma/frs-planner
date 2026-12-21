import { PrismaService } from "./prisma.service";

describe("PrismaService lifecycle", () => {
  it("connects and disconnects through Prisma lifecycle hooks", async () => {
    const service = Object.create(PrismaService.prototype) as PrismaService;
    service.$connect = jest.fn().mockResolvedValue(undefined);
    service.$disconnect = jest.fn().mockResolvedValue(undefined);

    await service.onModuleInit();
    await service.onModuleDestroy();

    expect(service.$connect).toHaveBeenCalledTimes(1);
    expect(service.$disconnect).toHaveBeenCalledTimes(1);
  });
});
