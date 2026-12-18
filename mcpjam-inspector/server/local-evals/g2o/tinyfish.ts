import { MCPClientManager } from "@mcpjam/sdk";
import { HOSTED_MODE } from "../../config.js";
import { makeAnswerSuite } from "../../g2o-swarm/datasets/answer-suite.js";
import { WEB_SEARCH } from "../../g2o-swarm/datasets/answer.js";
import { loadEvalEnv } from "../../g2o-swarm/mcp-util.js";
import { listSuites } from "../../g2o-swarm/suites.js";
import type { G2OTask } from "../../g2o-swarm/types.js";

const missingKey =
  "Set TINYFISH_API_KEY in your environment or ~/.mcpjam/eval.env.";

function apiKey() {
  return loadEvalEnv().TINYFISH_API_KEY?.trim();
}

const web = makeAnswerSuite(WEB_SEARCH, {
  id: "tinyfish",
  label: "TinyFish",
  product: "TinyFish web search",
  serverId: "tinyfish",
  readiness() {
    if (HOSTED_MODE) return ["Runs only in a local build."];
    return apiKey() ? [] : [missingKey];
  },
  createManager() {
    if (HOSTED_MODE) throw new Error("Runs only in a local build.");
    const key = apiKey();
    if (!key) throw new Error(missingKey);
    return new MCPClientManager({
      tinyfish: {
        url: "https://agent.tinyfish.ai/mcp",
        requestInit: { headers: { Authorization: `Bearer ${key}` } },
      },
    });
  },
});

// Preserve the original question and grading data shared with Swarm.
function onTinyFish(task: G2OTask): G2OTask {
  return { ...task, servers: ["tinyfish"] };
}

export const tinyfish = {
  ...web,
  tasks: () => web.tasks().map(onTinyFish),
  task(goalId: string) {
    const task = web.task(goalId);
    return task && onTinyFish(task);
  },
};

export function evaluateSuites() {
  return listSuites().map((suite) =>
    suite.info.id === "web-search-exa" ? tinyfish : suite,
  );
}

export function evaluateSuite(id: string) {
  const suite = evaluateSuites().find((candidate) => candidate.info.id === id);
  if (!suite) throw new Error("Unknown suite: " + id);
  return suite;
}
