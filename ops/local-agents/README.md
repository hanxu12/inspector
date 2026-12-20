# Private Inspector with local agents

Run the local Inspector from this checkout on Linux with a local Docker Engine,
Node from `mcpjam-inspector/.nvmrc`, and a non-root user who can run Docker.
The launcher publishes only on IPv4 loopback. Keep the terminal and access
link private. Do not put this container behind a public tunnel.

## Start

Run these commands at the repository root. The build uses the committed
version at HEAD and the existing Inspector Dockerfile. Rebuild after updating
the checkout.

```sh
bash ops/local-agents/build.sh
```

Choose the agents you need. For Codex and Claude Code, sign in on the host
with their respective CLIs and install the adapters with the same npm that
will start Inspector. You can omit either adapter and its agent argument.

```sh
npm install -g @agentclientprotocol/codex-acp@2.16.1 @agentclientprotocol/claude-agent-acp@0.115.0
node ops/local-agents/run.mjs codex claude-code
```

Open the private link printed in the terminal. In Playground, select an agent
and send a short message. A reply uses your subscription. The launch script
itself sends no model prompts. Stop it with Ctrl+C.

## Include Antigravity

Install the [Antigravity CLI](https://antigravity.google/docs/install/?tab=cli)
at `~/.local/bin/agy` on the Linux host. To start all three on a different
port, run the following command.

```sh
node ops/local-agents/run.mjs --port 6290 codex claude-code antigravity
```

The host keyring stays outside Docker. In a second terminal complete Google
sign-in inside the container. Use the chosen port in the container name
(the default is 6286). Enter the authorization code only in the CLI.

```sh
docker exec -it inspector-local-6290 agy login --no-browser
docker exec inspector-local-6290 agy login --status
```

## Credentials and lifetime

- Treat every enabled agent, tool, and MCP server as trusted. They share one
  container user and can read the selected logins. Use one agent per port
  to separate accounts.
- The launcher expects private regular files owned by your user at
  `~/.codex/auth.json` and `~/.claude/.credentials.json` for the corresponding
  agents. Keyring-only logins and custom config directories are unsupported.
- While running, the launcher watches the selected files. It publishes
  replacements through a private directory under `/dev/shm` mounted read-only
  in the container. A missing or unreadable login stops the launch. Changes
  made by a CLI inside Docker stay there. If a session expires, refresh the
  host login and start a new Playground conversation.
- Container home, workspaces, conversations and Antigravity sign-in are
  temporary. Stopping removes the container and the staged logins. A forced
  kill may leave the container or its private staging directory behind.
  Use `docker stop inspector-local-6286` if needed.
- Rebuilds and restarts never require mounting your home directory, the
  Docker socket, or the repository as a writable volume.

Run the launcher tests without Docker or real credentials with
`node --test ops/local-agents/__tests__/run.test.mjs`.
