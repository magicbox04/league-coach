export type Region = "americas" | "asia" | "europe" | "sea";

const PLATFORM_REGION: Record<string, Region> = {
  na1: "americas",
  br1: "americas",
  la1: "americas",
  la2: "americas",
  kr: "asia",
  jp1: "asia",
  euw1: "europe",
  eun1: "europe",
  tr1: "europe",
  ru: "europe",
  me1: "europe",
  oc1: "sea",
  sg2: "sea",
  ph2: "sea",
  th2: "sea",
  tw2: "sea",
  vn2: "sea",
};

/** match-v5에 쓰는 지역. */
export function matchRegion(platform: string): Region {
  const region = PLATFORM_REGION[platform.trim().toLowerCase()];
  if (!region) throw new Error(`알 수 없는 RIOT_PLATFORM: ${platform}`);
  return region;
}

/** account-v1에 쓰는 지역. account-v1에는 sea가 없어서 asia로 보낸다. */
export function accountRegion(platform: string): Exclude<Region, "sea"> {
  const region = matchRegion(platform);
  return region === "sea" ? "asia" : region;
}
