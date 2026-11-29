import { describe, expect, it } from "vitest";
import { classify } from "@/lib/analytics/sources";

describe("traffic source classification", () => {
  const self = "agent-portfolio-jet.vercel.app";
  it("recognises the big platforms", () => {
    expect(classify({ referrer: "https://www.linkedin.com/feed/", selfHost: self }).src).toBe("linkedin");
    expect(classify({ referrer: "https://l.instagram.com/", selfHost: self }).src).toBe("instagram");
    expect(classify({ referrer: "https://t.co/abc", selfHost: self }).src).toBe("x");
    expect(classify({ referrer: "https://github.com/Shanks07-404", selfHost: self }).src).toBe("github");
    expect(classify({ referrer: "https://www.google.co.uk/", selfHost: self }).src).toBe("google");
    expect(classify({ referrer: "https://old.reddit.com/r/x", selfHost: self }).src).toBe("reddit");
  });
  it("keeps only the domain of other sites", () => {
    expect(classify({ referrer: "https://blog.example.org/post?id=7", selfHost: self })).toEqual({ src: "other", host: "blog.example.org" });
  });
  it("tags beat referrers (apps hide referrers)", () => {
    expect(classify({ tag: "ig", referrer: "", selfHost: self }).src).toBe("instagram");
    expect(classify({ tag: "wa", referrer: "https://www.linkedin.com", selfHost: self }).src).toBe("whatsapp");
    expect(classify({ tag: "careers-fair", selfHost: self })).toEqual({ src: "other", tag: "careers-fair" });
    expect(classify({ tag: "<script>", selfHost: self }).src).toBe("direct");
  });
  it("self and empty referrers are direct; tailored links are company", () => {
    expect(classify({ referrer: `https://${self}/projects`, selfHost: self }).src).toBe("direct");
    expect(classify({ referrer: "", selfHost: self }).src).toBe("direct");
    expect(classify({ path: "/for/demo-ml", selfHost: self }).src).toBe("company");
  });
});
