import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { apply, inject, name } from '../src/index.js'
import { DEFAULT_ENVS, activationHint, deleteEnv, exportEnvs, importEnvs, moveEnv, normalizeEnv, seedDefaults, upsertEnv, useEnv } from '../src/core/envs.js'

function mockCtx() {
  const tools = new Map()
  const commands = new Map()
  return {
    tools,
    commands,
    ctx: {
      log() {},
      tools: { register: (d) => { tools.set(d.name, d); return () => tools.delete(d.name) } },
      commands: { register: (d) => { commands.set(d.name, d); return () => commands.delete(d.name) } },
    },
  }
}

test('plugin contract: 7 tools + 1 command', () => {
  const { ctx, tools, commands } = mockCtx()
  const dispose = apply(ctx)
  assert.equal(name, 'dsh-env-switch')
  assert.deepEqual([...inject].sort(), ['commands', 'tools'])
  assert.deepEqual([...tools.keys()].sort(), ['env_delete', 'env_export', 'env_import', 'env_list', 'env_move', 'env_save', 'env_use'])
  assert.deepEqual([...commands.keys()], ['env'])
  dispose()
  assert.equal(tools.size, 0)
})

test('normalizeEnv rejects a raw API key in keyEnv', () => {
  assert.throws(() => normalizeEnv({ name: 'x', keyEnv: 'sk-abcdefgh12345678' }), /NAME of an environment variable/)
  const e = normalizeEnv({ name: 'Prod Env', baseUrl: 'https://api.deepseek.com/', model: 'deepseek-chat', keyEnv: 'DEEPSEEK_API_KEY' })
  assert.equal(e.id, 'prod-env')
  assert.equal(e.baseUrl, 'https://api.deepseek.com')
  assert.ok(DEFAULT_ENVS.length >= 2)
})

test('seed, upsert, use, move, delete, export/import', () => {
  const store = { active: '', envs: [] }
  assert.equal(seedDefaults(store), 2)
  assert.equal(seedDefaults(store), 0)
  const saved = upsertEnv(store, { name: 'OpenAI', provider: 'openai', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o', keyEnv: 'OPENAI_API_KEY' })
  assert.equal(store.envs.length, 3)
  upsertEnv(store, { id: 'openai', name: 'OpenAI 2', model: 'gpt-4o-mini' })
  assert.equal(store.envs.length, 3)
  assert.equal(store.envs.find((e) => e.id === 'openai').name, 'OpenAI 2')
  const active = useEnv(store, 'openai')
  assert.equal(active.id, 'openai')
  assert.equal(store.active, 'openai')
  assert.match(activationHint(active), /OPENAI_API_KEY/)
  assert.equal(moveEnv(store, 'openai', 'top'), 0)
  assert.equal(store.envs[0].id, 'openai')
  assert.equal(moveEnv(store, 'openai', 1), 1)
  const json = exportEnvs(store)
  assert.ok(!json.includes('sk-'))
  const target = { active: '', envs: [] }
  const res = importEnvs(target, json)
  assert.equal(res.total, 3)
  assert.equal(importEnvs(target, json).updated, 3)
  assert.throws(() => importEnvs(target, '{bad json'), /Invalid JSON/)
  assert.equal(deleteEnv(store, 'openai'), true)
  assert.equal(deleteEnv(store, 'nope'), false)
  assert.ok(saved)
})

test('tools + command end to end', async () => {
  const { ctx, tools, commands } = mockCtx()
  apply(ctx)
  const dir = await mkdtemp(path.join(os.tmpdir(), 'envsw-'))
  try {
    const exec = { agent: { workspace: { path: dir } } }
    const list = await tools.get('env_list').execute({}, exec)
    assert.match(list, /DeepSeek/)
    const saved = await tools.get('env_save').execute({ name: 'My Relay', baseUrl: 'https://relay.example.com/v1', model: 'deepseek-reasoner', keyEnv: 'RELAY_KEY' }, exec)
    assert.match(saved, /Saved profile/)
    const bad = await tools.get('env_save').execute({ name: 'Leak', keyEnv: 'sk-1234567890abcdef' }, exec)
    assert.match(bad, /❌/)
    const used = await tools.get('env_use').execute({ id: 'my-relay' }, exec)
    assert.match(used, /Switched active profile/)
    const moved = await tools.get('env_move').execute({ id: 'my-relay', where: 'top' }, exec)
    assert.match(moved, /position 1 of 3/)
    const exp = await tools.get('env_export').execute({}, exec)
    assert.match(exp, /my-relay/)
    const imp = await tools.get('env_import').execute({ json: exp, mode: 'merge' }, exec)
    assert.match(imp, /2 updated|3 updated|0 added/)
    const del = await tools.get('env_delete').execute({ id: 'my-relay' }, exec)
    assert.match(del, /Deleted/)
    const cmd = await commands.get('env').handler({ rawInput: 'list', agent: { workspace: { path: dir } } })
    assert.equal(cmd.kind, 'success')
    const cmdUse = await commands.get('env').handler({ rawInput: 'use deepseek-default', agent: { workspace: { path: dir } } })
    assert.match(cmdUse.text, /Active: DeepSeek/)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})