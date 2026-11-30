export const liveDemoGenerator = "admin-live-demo-v2";
export const liveDemoProfiles = ["NORMAL", "PRESSURE"] as const;
export type LiveDemoProfile = (typeof liveDemoProfiles)[number];
export const liveDemoMaxSeconds = 300;
