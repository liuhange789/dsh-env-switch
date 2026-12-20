# Env Switch — named environment profiles, switched in one call

No config. No API key stored. Offline. Zero dependencies.

- Save named profiles: provider, base URL, default model, system prompt, and the **name** of the env var that holds the API key
- Switch with `env_use` (or `/env use <id>`) — the active profile is recorded and you get the exact values to apply
- Reorder profiles (`top` / `bottom` / `±1`), delete, export and import JSON
- Secrets are rejected: if `keyEnv` looks like an actual API key (`sk-…`), the plugin refuses to save it

DSH ≥ 0.2.0 · any model · works offline

## Install

```bash
dsh plugin --profile web add dsh-env-switch
```

Then ask "switch to my OpenRouter profile" or run:

```text
/env list
/env use deepseek-default
/env current
```

## Tools

| Tool | What it does |
| --- | --- |
| `env_list` | list profiles, mark the active one (seeds DeepSeek + local Ollama defaults on first use) |
| `env_save` | create or update a profile |
| `env_use` | switch the active profile and show what it changes |
| `env_delete` | delete a profile |
| `env_move` | reorder: `top`, `bottom`, `-1`, `+1` |
| `env_export` / `env_import` | JSON round trip (merge or replace) |

## Commands

| Command | What it does |
| --- | --- |
| `/env [list\|use <id>\|current\|delete <id>\|export]` | manage profiles from the command line |

## Compatibility

- `dsh` >= 0.2.2-rc.5 < 0.3.0, Node >= 20, MIT
- Zero dependencies, no network; data in `<workspace>/.dsh/env-switch/envs.json`

## Limits

Env Switch stores profile metadata only — it does not write your shell environment or call any LLM API itself. It tells you which env var to export and which base URL / model the active profile uses.

---

If Env Switch saves you from editing config files by hand, a ⭐ on [github.com/liuhange789/dsh-env-switch](https://github.com/liuhange789/dsh-env-switch) helps others find it.

[中文说明](./README.zh.md)