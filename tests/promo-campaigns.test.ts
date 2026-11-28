import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  deriveCampaignStatus,
  isCampaignActiveOnDate,
  normalizePromoCampaign,
  normalizePromoCampaignsPayload,
  pathsExcludedFromPromoPopup,
  readDismissedPromoIds,
  selectActivePromoCampaign,
  writeDismissedPromoIds,
} from "../lib/cms/promo-campaigns-shared.ts";
import type { PromoCampaign } from "../lib/cms/types.ts";

function campaign(
  partial: Partial<PromoCampaign> & Pick<PromoCampaign, "id">,
): PromoCampaign {
  return {
    title: partial.title ?? "Sale",
    message: partial.message ?? "Deal",
    image: "",
    imageAlt: "",
    offerBadge: "",
    imageFit: "contain",
    imageObjectPosition: "",
    ctaLabel: "Shop",
    ctaHref: "/sale",
    discountRuleIds: partial.discountRuleIds ?? [],
    startsOn: partial.startsOn ?? null,
    endsOn: partial.endsOn ?? null,
    enabled: partial.enabled ?? true,
    priority: partial.priority ?? 0,
    ...partial,
  };
}

describe("promo campaign schedule", () => {
  it("respects inclusive start/end in store dates", () => {
    const c = campaign({
      id: "eid",
      startsOn: "2026-11-20",
      endsOn: "2026-11-22",
      enabled: true,
    });
    assert.equal(isCampaignActiveOnDate(c, "2026-11-19"), false);
    assert.equal(isCampaignActiveOnDate(c, "2026-11-20"), true);
    assert.equal(isCampaignActiveOnDate(c, "2026-11-22"), true);
    assert.equal(isCampaignActiveOnDate(c, "2026-11-23"), false);
  });

  it("ignores disabled campaigns", () => {
    assert.equal(
      isCampaignActiveOnDate(
        campaign({ id: "x", enabled: false, startsOn: null, endsOn: null }),
        "2026-11-20",
      ),
      false,
    );
  });
});

describe("selectActivePromoCampaign", () => {
  it("picks highest priority then later startsOn then id", () => {
    const picks = selectActivePromoCampaign(
      [
        campaign({ id: "a", priority: 1, startsOn: "2026-11-01" }),
        campaign({ id: "b", priority: 5, startsOn: "2026-11-01" }),
        campaign({ id: "c", priority: 5, startsOn: "2026-11-10" }),
      ],
      "2026-11-20",
    );
    assert.equal(picks?.id, "c");
  });

  it("stable tie-break on equal priority and start", () => {
    const first = selectActivePromoCampaign(
      [
        campaign({ id: "zeta", priority: 1, startsOn: "2026-11-01" }),
        campaign({ id: "alpha", priority: 1, startsOn: "2026-11-01" }),
      ],
      "2026-11-20",
    );
    const second = selectActivePromoCampaign(
      [
        campaign({ id: "alpha", priority: 1, startsOn: "2026-11-01" }),
        campaign({ id: "zeta", priority: 1, startsOn: "2026-11-01" }),
      ],
      "2026-11-20",
    );
    assert.equal(first?.id, "alpha");
    assert.equal(second?.id, "alpha");
  });

  it("can prefer a preview campaign id when eligible", () => {
    const pick = selectActivePromoCampaign(
      [
        campaign({ id: "high", priority: 10 }),
        campaign({ id: "preview-me", priority: 0 }),
      ],
      "2026-11-20",
      { preferId: "preview-me" },
    );
    assert.equal(pick?.id, "preview-me");
  });
});

describe("normalizePromoCampaignsPayload", () => {
  it("drops invalid rows and disabled-by-default until enabled flag set", () => {
    const normalized = normalizePromoCampaignsPayload({
      campaigns: [
        { id: "ok", title: "Eid", enabled: true, priority: "3" },
        { id: "", title: "bad" },
        { title: "no-id", enabled: true },
        { id: "draftish", title: "Draft", enabled: false },
      ],
    });
    assert.equal(normalized.campaigns.length, 2);
    assert.equal(normalized.campaigns[0]?.enabled, true);
    assert.equal(normalized.campaigns[0]?.priority, 3);
    assert.equal(normalized.campaigns[1]?.enabled, false);
  });

  it("preserves offer badge, image fit, and focal point defaults", () => {
    const c = normalizePromoCampaign({
      id: "badge",
      title: "T",
      offerBadge: " Eid ",
      imageObjectPosition: "50% 30%",
      enabled: true,
    });
    assert.equal(c?.offerBadge, "Eid");
    assert.equal(c?.imageFit, "contain");
    assert.equal(c?.imageObjectPosition, "50% 30%");
    const cover = normalizePromoCampaign({
      id: "cover",
      title: "T",
      imageFit: "cover",
      enabled: true,
    });
    assert.equal(cover?.imageFit, "cover");
  });

  it("normalizes discountRuleIds and defaults missing to empty", () => {
    const withRules = normalizePromoCampaign({
      id: "linked",
      title: "T",
      discountRuleIds: [" r1 ", "r1", "r2", ""],
      enabled: true,
    });
    assert.deepEqual(withRules?.discountRuleIds, ["r1", "r2"]);
    const bare = normalizePromoCampaign({
      id: "bare",
      title: "T",
      enabled: true,
    });
    assert.deepEqual(bare?.discountRuleIds, []);
  });
});

describe("deriveCampaignStatus", () => {
  it("maps disabled scheduled active expired", () => {
    assert.equal(
      deriveCampaignStatus(
        campaign({ id: "d", enabled: false, startsOn: null, endsOn: null }),
        "2026-11-21",
      ),
      "disabled",
    );
    assert.equal(
      deriveCampaignStatus(
        campaign({
          id: "s",
          enabled: true,
          startsOn: "2026-12-01",
          endsOn: null,
        }),
        "2026-11-21",
      ),
      "scheduled",
    );
    assert.equal(
      deriveCampaignStatus(
        campaign({
          id: "a",
          enabled: true,
          startsOn: "2026-11-01",
          endsOn: "2026-11-30",
        }),
        "2026-11-21",
      ),
      "active",
    );
    assert.equal(
      deriveCampaignStatus(
        campaign({
          id: "e",
          enabled: true,
          startsOn: null,
          endsOn: "2026-11-01",
        }),
        "2026-11-21",
      ),
      "expired",
    );
  });
});

describe("promo dismiss session", () => {
  it("tracks dismissed ids so a new campaign can still show", () => {
    const raw = writeDismissedPromoIds(["old-campaign"]);
    const set = readDismissedPromoIds(raw);
    assert.equal(set.has("old-campaign"), true);
    assert.equal(set.has("new-campaign"), false);
  });
});

describe("pathsExcludedFromPromoPopup", () => {
  it("skips checkout, admin and account paths", () => {
    assert.equal(pathsExcludedFromPromoPopup("/"), false);
    assert.equal(pathsExcludedFromPromoPopup("/sale"), false);
    assert.equal(pathsExcludedFromPromoPopup("/checkout"), true);
    assert.equal(pathsExcludedFromPromoPopup("/checkout/confirm"), true);
    assert.equal(pathsExcludedFromPromoPopup("/admin/promotions"), true);
    assert.equal(pathsExcludedFromPromoPopup("/account/orders"), true);
    assert.equal(pathsExcludedFromPromoPopup("/login"), true);
  });
});
