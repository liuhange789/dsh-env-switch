/** Multi-environment profile store: provider, base URL, model, system prompt, API-key env var name. */
export const STORE_REL = '.dsh/env-switch/envs.json'

export const DEFAULT_ENVS = [
  {
    id: 'deepseek-default',
    name: 'DeepSeek（默认）',
    provider: 'deepseek',
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-chat',
    keyEnv: 'DEEPSEEK_API_KEY',
    systemPrompt: '',
    notes: 'DeepSeek 官方默认环境',
  },
  {
    id: 'local-ollama',
    name: '本地 Ollama',
    provider: 'ollama',
    baseUrl: 'http' + '://127.0.0.1:11434/v1',
    model: 'qwen2.5:14b',
    keyEnv: '',
    systemPrompt: '',
    notes: '本机离线模型，无需 Key',
  },
]

export function slugId(text) {
  const s = String(text ?? '').trim().toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-').replace(/^-+|-+$/g, '')
  return s || `env-${Date.now().toString(36)}`
}

export function normalizeEnv(input = {}) {
  const keyEnv = String(input.keyEnv ?? '').trim()
  if (/^(sk-|sk_|ghp_|npm_)[A-Za-z0-9_-]{8,}/.test(keyEnv)) {
    throw new Error('keyEnv must be the NAME of an environment variable (e.g. DEEPSEEK_API_KEY), not the API key value itself. Secrets are never stored by this plugin.')
  }
  const env = {
    id: input.id ? slugId(input.id) : slugId(input.name ?? input.model ?? ''),
    name: String(input.name ?? input.id ?? 'unnamed').trim() || 'unnamed',
    provider: String(input.provider ?? 'openai-compatible').trim(),
    baseUrl: String(input.baseUrl ?? '').trim().replace(/\/+$/, ''),
    model: String(input.model ?? '').trim(),
    keyEnv,
    systemPrompt: String(input.systemPrompt ?? ''),
    notes: String(input.notes ?? ''),
  }
  return env
}

export function loadStore(store) {
  if (!store || typeof store !== 'object') store = {}
  if (!Array.isArray(store.envs)) store.envs = []
  if (typeof store.active !== 'string') store.active = ''
  return store
}

export function seedDefaults(store) {
  loadStore(store)
  if (store.envs.length) return 0
  for (const e of DEFAULT_ENVS) store.envs.push({ ...e })
  if (!store.active) store.active = store.envs[0].id
  return store.envs.length
}

export function findEnv(store, id) {
  loadStore(store)
  const key = String(id ?? '').trim().toLowerCase()
  return store.envs.find((e) => e.id === key || e.name.toLowerCase() === key) ?? null
}

export function upsertEnv(store, input) {
  loadStore(store)
  const env = normalizeEnv(input)
  const idx = store.envs.findIndex((e) => e.id === env.id)
  if (idx >= 0) {
    const merged = { ...store.envs[idx] }
    for (const field of ['name', 'provider', 'baseUrl', 'model', 'keyEnv', 'systemPrompt', 'notes']) {
      if (input[field] !== undefined) merged[field] = env[field]
    }
    merged.id = env.id
    store.envs[idx] = merged
    return merged
  }
  store.envs.push(env)
  if (!store.active) store.active = env.id
  return env
}

export function deleteEnv(store, id) {
  loadStore(store)
  const env = findEnv(store, id)
  if (!env) return false
  store.envs = store.envs.filter((e) => e.id !== env.id)
  if (store.active === env.id) store.active = store.envs[0]?.id ?? ''
  return true
}

export function useEnv(store, id) {
  loadStore(store)
  const env = findEnv(store, id)
  if (!env) return null
  store.active = env.id
  return env
}

/** Move an env by delta (-1 up, +1 down) or to 'top' / 'bottom'. Returns new index or -1. */
export function moveEnv(store, id, where) {
  loadStore(store)
  const env = findEnv(store, id)
  if (!env) return -1
  const from = store.envs.indexOf(env)
  let to = from
  if (where === 'top') to = 0
  else if (where === 'bottom') to = store.envs.length - 1
  else to = Math.max(0, Math.min(store.envs.length - 1, from + Number(where || 0)))
  if (to === from) return from
  store.envs.splice(from, 1)
  store.envs.splice(to, 0, env)
  return to
}

export function exportEnvs(store) {
  loadStore(store)
  return JSON.stringify({ version: 1, active: store.active, envs: store.envs }, null, 2)
}

export function importEnvs(store, jsonText, { mode = 'merge' } = {}) {
  loadStore(store)
  let parsed
  try {
    parsed = JSON.parse(String(jsonText ?? ''))
  } catch (error) {
    throw new Error(`Invalid JSON: ${error.message}`)
  }
  const incoming = Array.isArray(parsed) ? parsed : parsed?.envs
  if (!Array.isArray(incoming)) throw new Error('Expected an array of envs or { envs: [...] }.')
  if (mode === 'replace') store.envs = []
  let added = 0
  let updated = 0
  for (const raw of incoming) {
    const env = normalizeEnv(raw)
    const idx = store.envs.findIndex((e) => e.id === env.id)
    if (idx >= 0) {
      store.envs[idx] = env
      updated += 1
    } else {
      store.envs.push(env)
      added += 1
    }
  }
  if (!store.active && store.envs.length) store.active = store.envs[0].id
  if (!store.envs.some((e) => e.id === store.active) && store.envs.length) store.active = store.envs[0].id
  return { added, updated, total: store.envs.length }
}

export function renderList(store) {
  loadStore(store)
  if (!store.envs.length) return 'No environments yet. Use env_save to add one.'
  const lines = ['## Env Switch', '']
  store.envs.forEach((e, i) => {
    const mark = e.id === store.active ? '●' : '○'
    lines.push(`${i + 1}. ${mark} **${e.name}** (\`${e.id}\`) — ${e.provider}${e.model ? ` · ${e.model}` : ''}${e.baseUrl ? ` · ${e.baseUrl}` : ''}${e.keyEnv ? ` · key: $${e.keyEnv}` : ' · no key'}`)
    if (e.notes) lines.push(`   ${e.notes}`)
  })
  lines.push('', '● = active. Switching does NOT copy secrets; it sets the active profile and tells you which env var to export.')
  return lines.join('\n')
}

/** Shell-agnostic snippet to activate an env in the current terminal. */
export function activationHint(env) {
  const lines = ['Apply this profile to your DSH process:']
  if (env.baseUrl) lines.push(`- BASE_URL: ${env.baseUrl}`)
  if (env.model) lines.push(`- MODEL: ${env.model}`)
  if (env.keyEnv) lines.push(`- API key: read from your environment variable \`${env.keyEnv}\` (value is never shown or stored)`)
  if (env.systemPrompt) lines.push(`- System prompt: ${env.systemPrompt.length} chars saved in the profile`)
  lines.push('', 'Inside DSH the active profile is recorded in .dsh/env-switch/envs.json; the next session (or the launcher reading "active") picks it up. To set the key in the current shell: export ' + (env.keyEnv || 'YOUR_API_KEY') + '=...')
  return lines.join('\n')
}