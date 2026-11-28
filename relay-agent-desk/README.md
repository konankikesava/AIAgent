# Relay agent computers

A personal workspace with a Chief of Staff and eight specialists. Each agent can read its files, execute a multi-step task, save an output, and hand it to a colleague. The Computer tab is the starting point. Existing conversations and birthday contacts stay available in the Conversation tab.

## Run the first task

Open **Computer → Run sample task**. The agent reads a fictional meeting note, extracts two action items, and writes `action-items.csv`. Open the file to download it, view it in the agent browser, or hand it to another agent. To use your own information, choose **Add file** or expand **Paste source notes**. Supported built-in tasks include “Create an action checklist”, “Create a brief”, and “List my files”. The activity log records the actual file operations. From Conversation, use **Run: create a brief** with a text attachment.

## Run locally with Node.js 22 or later

From the repository root:

```sh
cd relay-agent-desk
npm run start:process
```

Open **http://127.0.0.1:4317**. There are no npm dependencies. Local process mode runs real child processes and writes files under `~/.relay-computers/<agent>`. Set `RELAY_DATA` to change the parent directory. These processes share your operating-system account. This mode uses a sandboxed document viewer in your browser.

## Give each agent a Linux container

Install Docker with Linux container support and Node.js 22 or later. From this directory:

```sh
npm run build:computer
npm start
```

Open the same loopback URL. The coordinator starts a named Linux container for each agent on first access. Its persistent Docker volume is mounted at `/work`. Each file version has its own directory containing the original filename and metadata. Containers run as a non-root user with a read-only root filesystem, bounded resources, and networking disabled. Opening an output with **Open in agent browser** runs Chromium in that agent’s container and returns a PNG of the actual rendered document. File content is escaped into an inert document. The browser viewer is for workspace files. It does not sign in to external sites or control your personal desktop.

Stop the Node server with Ctrl+C. To stop one agent container, use `docker ps --filter label=relay.instance=personal`, then `docker stop <container-name>`. Its data volume survives. The next request restarts it. Set `RELAY_INSTANCE` to a distinct lowercase name if running two container installations. The local coordinator binds to loopback and is designed for a single user. Keep its HTTP port private.

## Use an Ollama model

Start Ollama and install a model that can follow JSON tool instructions. Set `OLLAMA_MODEL` to the exact installed name before launching either local mode. For example, on macOS or Linux:

```sh
OLLAMA_MODEL=gemma4 npm start
```

On Windows PowerShell:

```powershell
$env:OLLAMA_MODEL = "gemma4"
npm start
```

`OLLAMA_HOST` defaults to `http://127.0.0.1:11434`. The coordinator calls Ollama. The model can list files, request file contents, and write a deliverable in up to eight turns. A task with explicitly selected files limits its reads to those files. Requests that fail or exceed the turn limit surface an error. A successful write produces a run receipt. Built-in recipes work without a model.

## Hosted edition

The hosted app runs tasks in a dedicated Web Worker per active agent and saves files in IndexedDB in the current browser profile. Its Workspace settings can enable a supported device’s built-in language model. File handoffs copy the selected document into the receiving workspace. Clearing the browser’s site data removes device-local records. Use Download for a portable copy. Local Linux and hosted browser workspaces use independent storage. Runs in the hosted edition depend on the tab remaining open.

## Verify

```sh
npm test
```

The test suite exercises the local HTTP API, child processes, disk persistence between operations, cross-agent file boundaries, a two-turn model tool loop using a deterministic test double, and document rendering. Live Ollama output depends on the chosen model. Building the Docker image requires access to the Node image registry and Debian package mirrors.
