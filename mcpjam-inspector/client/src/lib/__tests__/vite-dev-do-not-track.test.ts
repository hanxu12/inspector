import { afterEach, describe, expect, it } from "vitest";
import {
  devDoNotTrack,
  devDoNotTrackTags,
  devLocalDemo,
  devLocalDemoTags,
} from "../../../vite-dev-do-not-track";
import {
  getRuntimeDoNotTrack,
  isDemoAgents,
  isLocalDemo,
} from "../runtime-config";

afterEach(() => {
  delete window.__MCP_RUNTIME_CONFIG__;
});

describe("the dev server's DO_NOT_TRACK", () => {
  it.each(["1", "true"])(
    "opts the dev document out before the bundle runs, with DO_NOT_TRACK=%s",
    (value) => {
      const [tag, ...rest] = devDoNotTrackTags(value);
      expect(rest).toEqual([]);
      expect(tag).toMatchObject({ tag: "script", injectTo: "head-prepend" });

      // Kept beside whatever runtime config the document already carries.
      window.__MCP_RUNTIME_CONFIG__ = {
        sandboxOrigin: "https://sandbox.example.com",
      };
      new Function(String(tag.children))();
      expect(window.__MCP_RUNTIME_CONFIG__).toEqual({
        sandboxOrigin: "https://sandbox.example.com",
        doNotTrack: true,
      });
      expect(getRuntimeDoNotTrack()).toBe(true);
    },
  );

  it.each([undefined, "", "0", "false", "yes"])(
    "adds nothing with DO_NOT_TRACK=%s",
    (value) => {
      expect(devDoNotTrackTags(value)).toEqual([]);
    },
  );

  it("applies to the dev server only; a build gets the server's runtime config", () => {
    expect(devDoNotTrack("1").apply).toBe("serve");
  });
});

describe("the dev server's localDemo / demoAgents", () => {
  it("injects localDemo and demoAgents when MCPJAM_LOCAL_DEMO=true", () => {
    const [tag, ...rest] = devLocalDemoTags({
      MCPJAM_LOCAL_DEMO: "true",
      MCPJAM_DEMO_AGENTS: "true",
    });
    expect(rest).toEqual([]);
    expect(tag).toMatchObject({ tag: "script", injectTo: "head-prepend" });

    new Function(String(tag.children))();
    expect(isLocalDemo()).toBe(true);
    expect(isDemoAgents()).toBe(true);
  });

  it("injects nothing when hosted mode is active or MCPJAM_LOCAL_DEMO is unset", () => {
    expect(devLocalDemoTags({})).toEqual([]);
    expect(
      devLocalDemoTags({
        MCPJAM_LOCAL_DEMO: "true",
        VITE_MCPJAM_HOSTED_MODE: "true",
      }),
    ).toEqual([]);
  });

  it("applies to the dev server only", () => {
    expect(devLocalDemo({ MCPJAM_LOCAL_DEMO: "true" }).apply).toBe("serve");
  });
});
