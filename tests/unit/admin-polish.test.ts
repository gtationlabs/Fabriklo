import { describe, expect, it, vi } from "vitest";
import { rankItems } from "@/components/admin/admin-topbar";
import { ADMIN_MENU, menuTrail } from "@/lib/admin/nav";
import { dismissToast, getToasts, subscribeToasts, toast } from "@/lib/admin/toast";

describe("menu trail (breadcrumbs)", () => {
  it("walks from the top section down to the page", () => {
    expect(menuTrail(ADMIN_MENU, "/admin/fabrics")).toEqual(["Catalogue", "Fabrics"]);
    expect(menuTrail(ADMIN_MENU, "/admin")).toEqual(["Dashboard"]);
    expect(menuTrail(ADMIN_MENU, null)).toEqual([]);
    expect(menuTrail(ADMIN_MENU, "/admin/nowhere")).toEqual([]);
  });
});

describe("page search ranking", () => {
  const items = [
    { href: "/a", label: "Fabrics", trail: "Catalogue" },
    { href: "/b", label: "Size guides", trail: "Catalogue" },
    { href: "/c", label: "Invoice & packing slip", trail: "Settings › Store", keywords: "receipt vat print" },
    { href: "/d", label: "All products", trail: "Catalogue" },
  ];
  it("puts label prefixes first, then words, then section and keywords", () => {
    expect(rankItems(items, "fab").map((i) => i.href)).toEqual(["/a"]);
    expect(rankItems(items, "guid").map((i) => i.href)).toEqual(["/b"]);
    expect(rankItems(items, "catalogue").map((i) => i.href)).toEqual(["/d", "/a", "/b"]);
    expect(rankItems(items, "vat").map((i) => i.href)).toEqual(["/c"]);
    expect(rankItems(items, "  ")).toHaveLength(4);
    expect(rankItems(items, "zzz")).toEqual([]);
  });
});

describe("toast store", () => {
  it("queues at most four toasts, notifies listeners and expires them", () => {
    vi.useFakeTimers();
    const seen = vi.fn();
    const off = subscribeToasts(seen);
    for (let i = 0; i < 6; i++) toast("success", `t${i}`);
    expect(getToasts().map((t) => t.title)).toEqual(["t2", "t3", "t4", "t5"]);
    expect(seen).toHaveBeenCalledTimes(6);
    dismissToast(getToasts()[0]!.id);
    expect(getToasts()).toHaveLength(3);
    vi.advanceTimersByTime(4000);
    expect(getToasts()).toEqual([]);
    off();
    vi.useRealTimers();
  });
});
