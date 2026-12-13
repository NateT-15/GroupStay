import { describe, expect, it } from "vitest";
import { costPerTraveler, leadingOption, nightsBetween } from "@/lib/cost";

describe("cost split", () => {
  it("splits evenly: $2,000 ÷ 5 travelers = $400", () => {
    expect(costPerTraveler(2000, 5)).toBe(400);
  });
  it("rounds to cents", () => {
    expect(costPerTraveler(1000, 3)).toBe(333.33);
  });
  it("is 0 with no travelers", () => {
    expect(costPerTraveler(1000, 0)).toBe(0);
  });
});

describe("voting", () => {
  it("picks the option with the most votes", () => {
    expect(leadingOption([{ accommodationId: "a", votes: 1 }, { accommodationId: "b", votes: 3 }])).toBe("b");
  });
  it("has no leader without votes", () => {
    expect(leadingOption([{ accommodationId: "a", votes: 0 }])).toBeNull();
  });
});

describe("nights", () => {
  it("counts nights between dates", () => {
    expect(nightsBetween("2027-06-01", "2027-06-05")).toBe(4);
  });
});
