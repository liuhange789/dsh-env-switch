import path from 'node:path'
import { createLogger, registerCommand, registerTool, workspacePath } from './kit/host.js'
import { JsonStore } from './kit/store.js'
import { STORE_REL } from './core/envs.js'
import { activationHint, deleteEnv, exportEnvs, findEnv, importEnvs, loadStore, moveEnv, renderList, seedDefaults, upsertEnv, useEnv } from './core/envs.js'

export const name = 'dsh-env-switch'
export const inject = ['commands', 'tools']

async function loadEnvStore(workspace) {
  const store = new JsonStore(path.join(workspace, STORE_REL), { active: '', envs: [] })
  const data = await store.load()
  loadStore(data)
  return { store, data }
}

export function apply(ctx) {
  const log = createLogger(ctx, name)
  const disposers = []

  disposers.push(
    registerTool(ctx, {
      name: 'env_list',
      description: 'List saved multi-environment profiles (name, provider, base URL, model, API-key env var name, notes) and show which one is active. Seeds two defaults on first use.',
      parameters: { type: 'object', additionalProperties: false, properties: {} },
      async execute(_args, exec) {
        const { store, data } = await loadEnvStore(workspacePath(exec))
        if (seedDefaults(data)) await store.save(data)
        return renderList(data)
      },
    }),
  )

  disposers.push(
    registerTool(ctx, {
      name: 'env_save',
      description: 'Create or update an environment profile: name, provider, baseUrl, model, keyEnv (the NAME of the env var holding the API key — never the key value), systemPrompt, notes. Secrets are rejected.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['name'],
        properties: {
          name: { type: 'string', description: 'Display name; also used to build the id when id is omitted' },
          id: { type: 'string', description: 'Stable id (slug); existing id → update' },
          provider: { type: 'string', description: 'e.g. deepseek, openai, anthropic, ollama, openai-compatible' },
          baseUrl: { type: 'string', description: 'API base URL' },
          model: { type: 'string', description: 'Default model, e.g. deepseek-chat' },
          keyEnv: { type: 'string', description: 'Name of the environment variable that holds the API key, e.g. DEEPSEEK_API_KEY' },
          systemPrompt: { type: 'string', description: 'Default system prompt for this environment' },
          notes: { type: 'string', description: 'Any notes' },
        },
      },
      async execute(args, exec) {
        const { store, data } = await loadEnvStore(workspacePath(exec))
        try {
          const env = upsertEnv(data, args)
          await store.save(data)
          log.info(`saved env ${env.id}`)
          return `Saved profile **${env.name}** (\`${env.id}\`). ${data.envs.length} profile(s), active: ${data.active}.`
        } catch (error) {
          return `❌ ${error.message}`
        }
      },
    }),
  )

  disposers.push(
    registerTool(ctx, {
      name: 'env_use',
      description: 'Switch the active environment profile to the given id or name and show what it changes (base URL, model, which env var holds the key).',
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['id'],
        properties: { id: { type: 'string', description: 'Profile id or name' } },
      },
      async execute(args, exec) {
        const { store, data } = await loadEnvStore(workspacePath(exec))
        const env = useEnv(data, args.id)
        if (!env) return `❌ No profile "${args.id}". Use env_list to see ids.`
        await store.save(data)
        return `Switched active profile to **${env.name}** (\`${env.id}\`).\n\n${activationHint(env)}`
      },
    }),
  )

  disposers.push(
    registerTool(ctx, {
      name: 'env_delete',
      description: 'Delete an environment profile by id or name.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['id'],
        properties: { id: { type: 'string', description: 'Profile id or name' } },
      },
      async execute(args, exec) {
        const { store, data } = await loadEnvStore(workspacePath(exec))
        const ok = deleteEnv(data, args.id)
        if (!ok) return `❌ No profile "${args.id}".`
        await store.save(data)
        return `Deleted "${args.id}". Active: ${data.active || '(none)'}.`
      },
    }),
  )

  disposers.push(
    registerTool(ctx, {
      name: 'env_move',
      description: 'Reorder a profile in the list: delta -1 moves up, +1 moves down, or "top" / "bottom".',
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'where'],
        properties: {
          id: { type: 'string', description: 'Profile id or name' },
          where: { type: 'string', description: '-1, 1, "top" or "bottom"' },
        },
      },
      async execute(args, exec) {
        const { store, data } = await loadEnvStore(workspacePath(exec))
        const where = ['top', 'bottom'].includes(String(args.where)) ? String(args.where) : Number(args.where) || 0
        const idx = moveEnv(data, args.id, where)
        if (idx < 0) return `❌ No profile "${args.id}".`
        await store.save(data)
        return `Moved "${args.id}" to position ${idx + 1} of ${data.envs.length}.`
      },
    }),
  )

  disposers.push(
    registerTool(ctx, {
      name: 'env_export',
      description: 'Export all environment profiles (without secrets — only env var names) as JSON.',
      parameters: { type: 'object', additionalProperties: false, properties: {} },
      async execute(_args, exec) {
        const { data } = await loadEnvStore(workspacePath(exec))
        return exportEnvs(data)
      },
    }),
  )

  disposers.push(
    registerTool(ctx, {
      name: 'env_import',
      description: 'Import environment profiles from JSON (array or {active, envs}); mode "merge" updates matching ids, "replace" wipes first.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['json'],
        properties: {
          json: { type: 'string', description: 'JSON text exported by env_export' },
          mode: { type: 'string', enum: ['merge', 'replace'], description: 'Import mode (default merge)' },
        },
      },
      async execute(args, exec) {
        const { store, data } = await loadEnvStore(workspacePath(exec))
        try {
          const result = importEnvs(data, args.json, { mode: args.mode === 'replace' ? 'replace' : 'merge' })
          await store.save(data)
          return `Imported: +${result.added} added, ${result.updated} updated, ${result.total} total.`
        } catch (error) {
          return `❌ ${error.message}`
        }
      },
    }),
  )

  disposers.push(
    registerCommand(ctx, {
      name: 'env',
      description: 'Env Switch: /env [list | use <id> | current | delete <id> | export]',
      input: '[list|use <id>|current|delete <id>|export]',
      handler: async (raw, invocation) => {
        const inv = typeof raw === 'string' ? invocation ?? {} : raw ?? {}
        const ws = workspacePath(inv)
        const { store, data } = await loadEnvStore(ws)
        if (seedDefaults(data)) await store.save(data)
        const text = String(typeof raw === 'string' ? raw : raw?.rawInput ?? '').trim()
        const [cmd = 'list', ...rest] = text.split(/\s+/)
        if (cmd === 'use') {
          const env = useEnv(data, rest.join(' '))
          if (!env) throw new Error(`No profile "${rest.join(' ')}".`)
          await store.save(data)
          return `Active: ${env.name} (${env.id}) · ${env.model || 'no model'}${env.baseUrl ? ' · ' + env.baseUrl : ''}`
        }
        if (cmd === 'current') {
          const env = findEnv(data, data.active)
          return env ? `Active: ${env.name} (${env.id})\n\n${activationHint(env)}` : 'No active profile.'
        }
        if (cmd === 'delete') {
          const ok = deleteEnv(data, rest.join(' '))
          if (!ok) throw new Error(`No profile "${rest.join(' ')}".`)
          await store.save(data)
          return `Deleted. Active: ${data.active || '(none)'}`
        }
        if (cmd === 'export') return exportEnvs(data)
        return renderList(data)
      },
    }),
  )

  return () => {
    for (const dispose of disposers) {
      try {
        dispose?.()
      } catch {
        // best effort
      }
    }
  }
}