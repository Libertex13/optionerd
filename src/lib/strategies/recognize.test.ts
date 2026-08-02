import { describe, expect, it } from "vitest";
import {
  recognizeStrategy,
  fromPositionLegs,
  fromSavedTradeLegs,
  type RecognizerLeg,
} from "./recognize";

const NEAR = "2026-08-21";
const FAR = "2026-11-20";

/** Terse leg builder so the shape under test stays readable. */
function leg(
  side: "long" | "short",
  type: "call" | "put",
  strike: number,
  expiry: string = NEAR,
  quantity = 1,
): RecognizerLeg {
  return { side, type, strike, quantity, expiry };
}

describe("strategies/recognize — single legs", () => {
  it("recognizes all four single-leg positions", () => {
    expect(recognizeStrategy([leg("long", "call", 100)])).toBe("long-call");
    expect(recognizeStrategy([leg("long", "put", 100)])).toBe("long-put");
    expect(recognizeStrategy([leg("short", "call", 100)])).toBe("short-call");
    expect(recognizeStrategy([leg("short", "put", 100)])).toBe("short-put");
  });

  it("returns null for an empty leg set", () => {
    expect(recognizeStrategy([])).toBeNull();
  });
});

describe("strategies/recognize — stock combinations", () => {
  it("recognizes a covered call", () => {
    const result = recognizeStrategy([leg("short", "call", 105)], {
      side: "long",
      quantity: 100,
    });
    expect(result).toBe("covered-call");
  });

  it("recognizes a covered put as short stock against a short put", () => {
    const result = recognizeStrategy([leg("short", "put", 95)], {
      side: "short",
      quantity: 100,
    });
    expect(result).toBe("covered-put");
  });

  it("recognizes a protective put", () => {
    const result = recognizeStrategy([leg("long", "put", 95)], {
      side: "long",
      quantity: 100,
    });
    expect(result).toBe("protective-put");
  });

  it("recognizes a collar — long stock, put below, call above", () => {
    const result = recognizeStrategy(
      [leg("long", "put", 95), leg("short", "call", 110)],
      { side: "long", quantity: 100 },
    );
    expect(result).toBe("collar");
  });

  it("rejects a collar whose put sits above its call", () => {
    const result = recognizeStrategy(
      [leg("long", "put", 110), leg("short", "call", 95)],
      { side: "long", quantity: 100 },
    );
    expect(result).toBeNull();
  });

  it("does not call a long call against long stock a covered call", () => {
    const result = recognizeStrategy([leg("long", "call", 105)], {
      side: "long",
      quantity: 100,
    });
    expect(result).toBeNull();
  });
});

describe("strategies/recognize — verticals", () => {
  it("recognizes a bull call spread — long the lower strike", () => {
    const result = recognizeStrategy([
      leg("long", "call", 100),
      leg("short", "call", 110),
    ]);
    expect(result).toBe("bull-call-spread");
  });

  it("recognizes a bear call spread — short the lower strike", () => {
    const result = recognizeStrategy([
      leg("short", "call", 100),
      leg("long", "call", 110),
    ]);
    expect(result).toBe("bear-call-spread");
  });

  it("recognizes a bull put spread — short the higher strike", () => {
    const result = recognizeStrategy([
      leg("short", "put", 100),
      leg("long", "put", 90),
    ]);
    expect(result).toBe("bull-put-spread");
  });

  it("recognizes a bear put spread — long the higher strike", () => {
    const result = recognizeStrategy([
      leg("long", "put", 100),
      leg("short", "put", 90),
    ]);
    expect(result).toBe("bear-put-spread");
  });

  it("is order-independent", () => {
    const ascending = recognizeStrategy([
      leg("long", "call", 100),
      leg("short", "call", 110),
    ]);
    const descending = recognizeStrategy([
      leg("short", "call", 110),
      leg("long", "call", 100),
    ]);
    expect(ascending).toBe(descending);
  });

  it("rejects a ratio spread as a vertical", () => {
    const result = recognizeStrategy([
      leg("long", "call", 100, NEAR, 1),
      leg("short", "call", 110, NEAR, 2),
    ]);
    expect(result).toBeNull();
  });

  it("rejects two legs on the same side", () => {
    const result = recognizeStrategy([
      leg("long", "call", 100),
      leg("long", "call", 110),
    ]);
    expect(result).toBeNull();
  });

  it("rejects a same-strike same-expiry pair as a closed-out position", () => {
    const result = recognizeStrategy([
      leg("long", "call", 100),
      leg("short", "call", 100),
    ]);
    expect(result).toBeNull();
  });
});

describe("strategies/recognize — calendars and diagonals", () => {
  it("recognizes a call calendar — same strike, different expiry", () => {
    const result = recognizeStrategy([
      leg("short", "call", 100, NEAR),
      leg("long", "call", 100, FAR),
    ]);
    expect(result).toBe("call-calendar");
  });

  it("recognizes a put calendar", () => {
    const result = recognizeStrategy([
      leg("short", "put", 100, NEAR),
      leg("long", "put", 100, FAR),
    ]);
    expect(result).toBe("put-calendar");
  });

  it("recognizes a call diagonal — different strike and expiry", () => {
    const result = recognizeStrategy([
      leg("short", "call", 105, NEAR),
      leg("long", "call", 100, FAR),
    ]);
    expect(result).toBe("call-diagonal");
  });

  it("recognizes a put diagonal", () => {
    const result = recognizeStrategy([
      leg("short", "put", 95, NEAR),
      leg("long", "put", 100, FAR),
    ]);
    expect(result).toBe("put-diagonal");
  });

  it("does not mistake a diagonal for a vertical", () => {
    const diagonal = recognizeStrategy([
      leg("long", "call", 100, FAR),
      leg("short", "call", 110, NEAR),
    ]);
    expect(diagonal).toBe("call-diagonal");
  });
});

describe("strategies/recognize — straddles and strangles", () => {
  it("recognizes a long straddle", () => {
    const result = recognizeStrategy([
      leg("long", "call", 100),
      leg("long", "put", 100),
    ]);
    expect(result).toBe("long-straddle");
  });

  it("recognizes a short straddle", () => {
    const result = recognizeStrategy([
      leg("short", "call", 100),
      leg("short", "put", 100),
    ]);
    expect(result).toBe("short-straddle");
  });

  it("recognizes a long strangle", () => {
    const result = recognizeStrategy([
      leg("long", "call", 110),
      leg("long", "put", 90),
    ]);
    expect(result).toBe("long-strangle");
  });

  it("recognizes a short strangle", () => {
    const result = recognizeStrategy([
      leg("short", "call", 110),
      leg("short", "put", 90),
    ]);
    expect(result).toBe("short-strangle");
  });

  it("rejects a call and put on opposite sides", () => {
    const result = recognizeStrategy([
      leg("long", "call", 100),
      leg("short", "put", 100),
    ]);
    expect(result).toBeNull();
  });

  it("rejects a straddle spanning two expiries", () => {
    const result = recognizeStrategy([
      leg("long", "call", 100, NEAR),
      leg("long", "put", 100, FAR),
    ]);
    expect(result).toBeNull();
  });
});

describe("strategies/recognize — butterflies and irons", () => {
  it("recognizes a call butterfly with a 1-2-1 body", () => {
    const result = recognizeStrategy([
      leg("long", "call", 95),
      leg("short", "call", 100, NEAR, 2),
      leg("long", "call", 105),
    ]);
    expect(result).toBe("call-butterfly");
  });

  it("rejects a butterfly with unequal wing spacing", () => {
    const result = recognizeStrategy([
      leg("long", "call", 95),
      leg("short", "call", 100, NEAR, 2),
      leg("long", "call", 115),
    ]);
    expect(result).toBeNull();
  });

  it("rejects a butterfly whose body is not double the wings", () => {
    const result = recognizeStrategy([
      leg("long", "call", 95),
      leg("short", "call", 100),
      leg("long", "call", 105),
    ]);
    expect(result).toBeNull();
  });

  it("recognizes an iron condor — gap between the short strikes", () => {
    const result = recognizeStrategy([
      leg("long", "put", 90),
      leg("short", "put", 95),
      leg("short", "call", 105),
      leg("long", "call", 110),
    ]);
    expect(result).toBe("iron-condor");
  });

  it("recognizes an iron butterfly — short strikes meet at the body", () => {
    const result = recognizeStrategy([
      leg("long", "put", 90),
      leg("short", "put", 100),
      leg("short", "call", 100),
      leg("long", "call", 110),
    ]);
    expect(result).toBe("iron-butterfly");
  });

  it("rejects an inverted iron structure with long body and short wings", () => {
    const result = recognizeStrategy([
      leg("short", "put", 90),
      leg("long", "put", 95),
      leg("long", "call", 105),
      leg("short", "call", 110),
    ]);
    expect(result).toBeNull();
  });

  it("rejects a four-leg set spanning two expiries", () => {
    const result = recognizeStrategy([
      leg("long", "put", 90, NEAR),
      leg("short", "put", 95, NEAR),
      leg("short", "call", 105, FAR),
      leg("long", "call", 110, FAR),
    ]);
    expect(result).toBeNull();
  });

  it("returns null beyond four legs", () => {
    const result = recognizeStrategy([
      leg("long", "put", 90),
      leg("short", "put", 95),
      leg("short", "call", 105),
      leg("long", "call", 110),
      leg("long", "call", 120),
    ]);
    expect(result).toBeNull();
  });
});

describe("strategies/recognize — adapters", () => {
  it("recognizes a covered call stored as a saved trade", () => {
    const { legs, stockLeg } = fromSavedTradeLegs(
      [
        {
          position_type: "short",
          option_type: "call",
          strike_price: 105,
          quantity: 1,
          expiration_date: NEAR,
        },
      ],
      { position_type: "long", quantity: 100 },
    );
    expect(recognizeStrategy(legs, stockLeg)).toBe("covered-call");
  });

  it("recognizes a diagonal stored as a portfolio position", () => {
    const { legs, stockLeg } = fromPositionLegs(
      [
        {
          side: "short",
          type: "call",
          strike: 105,
          quantity: 1,
          expiration_date: NEAR,
        },
        {
          side: "long",
          type: "call",
          strike: 100,
          quantity: 1,
          expiration_date: FAR,
        },
      ],
      null,
    );
    expect(recognizeStrategy(legs, stockLeg)).toBe("call-diagonal");
  });
});
