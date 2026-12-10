import { describe, expect, it } from "vitest";
import { access, canAccess, homeFor, isPageId, pages, workspaceRoles, sidebarFor } from "../../src/features/session/model/permissions";
import { isRole } from "../../src/features/session/model/roles";
import { buildDashboard, getPublished, validateQuestion } from "../../src/features/dashboard/model/dashboard";
import { demoSeed } from "../../src/features/dashboard/model/demo-data";

describe("role-based navigation", () => {
  it.each(workspaceRoles)("uses an allowed home for %s", (role) => {
    expect(canAccess(role, homeFor(role))).toBe(true);
    expect(new Set(access[role]).size).toBe(access[role].length);
  });
  it("keeps protected areas out of team and manager navigation", () => {
    expect(canAccess("team", "agents")).toBe(false);
    expect(canAccess("manager", "members")).toBe(false);
    expect(sidebarFor("new")).toEqual(["onboard", "chat", "code", "team-qa", "extract", "assessment"]);
    expect(access.mentor).toEqual([]);
    expect(access.admin).toEqual([]);
    expect(Object.keys(pages)).not.toContain("profile");
  });
  it("rejects unknown and prototype names", () => {
    expect(isRole("root")).toBe(false);
    expect(isPageId("constructor")).toBe(false);
    expect(isPageId("__proto__")).toBe(false);
    expect(canAccess("constructor", "dashboard")).toBe(false);
    expect(canAccess("team", "__proto__")).toBe(false);
  });
});
describe("dashboard", () => {
  it("never promotes pending versions", () => {
    const document = demoSeed.documents.find((item) => item.id === "d1");
    expect(document).toBeDefined();
    if (!document) throw new Error("Missing fixture");
    expect(getPublished(document)?.v).toBe("1.0");
    expect(buildDashboard(demoSeed, "Analysis").recent.every((item) => item.version.status === "published")).toBe(true);
  });
  it("uses the latest published version even when the data is unsorted", () => {
    const document = demoSeed.documents[0];
    if (!document) throw new Error("Missing fixture");
    const older = { v: "1.0", status: "published", date: "۱۴۰۵/۰۹/۰۱", note: "", content: "older" } as const;
    const latest = { ...older, v: "2.0", date: "1405/09/05" };
    const pending = { ...older, v: "3.0", status: "pending", date: "1405/09/06" } as const;
    const versions = [latest, pending, older];
    expect(getPublished({ ...document, versions })).toEqual(latest);
    expect(versions).toEqual([latest, pending, older]);
  });
  it("rejects invalid questions", () => {
    expect(validateQuestion(" ")).toBeDefined();
    expect(validateQuestion("س".repeat(2001))).toBeDefined();
    expect(validateQuestion("سؤال معتبر")).toBeUndefined();
  });
});
