// Generated from src/client.js by scripts/build.mjs; do not edit.
;(function () {
  const registry = window.__ModuleLoader__
  if (registry === undefined || typeof registry.load !== 'function') {
    console.error('dsh-env-switch: window.__ModuleLoader__ is unavailable')
    return
  }
  registry.load({
    id: 'dsh-env-switch',
    factory: function (require) {
      var module = { exports: {} }
      var exports = module.exports
/**
 * Browser half: an environment badge in the Session header. Pick local / dev /
 * staging / prod; the choice is remembered per browser and shown at a glance, so
 * a prompt sent to staging never looks like one sent to prod.
 */
const React = require('react')

const h = React.createElement
const STORE_KEY = 'dsh.env-switch.active'

const ENVS = [
  { id: 'local', label: '本地', color: '#8c8c8c', hint: '本机进程、本地文件、无外网副作用' },
  { id: 'dev', label: '开发', color: '#1677ff', hint: '开发环境：可随意试错' },
  { id: 'staging', label: '预发', color: '#fa8c16', hint: '预发环境：接近生产，谨慎写入' },
  { id: 'prod', label: '生产', color: '#cf1322', hint: '生产环境：每一次写入都有真实影响' },
]

function readActive() {
  try {
    const raw = window.localStorage.getItem(STORE_KEY)
    return ENVS.some((env) => env.id === raw) ? raw : 'local'
  } catch {
    return 'local'
  }
}

function EnvSwitch() {
  const [active, setActive] = React.useState(() => readActive())
  const [open, setOpen] = React.useState(false)
  React.useEffect(() => {
    if (!open) return undefined
    const close = (event) => {
      if (event.target instanceof Element && event.target.closest('[data-dsh-env-switch]')) return
      setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const current = ENVS.find((env) => env.id === active) ?? ENVS[0]
  const choose = (id) => {
    setActive(id)
    setOpen(false)
    try {
      window.localStorage.setItem(STORE_KEY, id)
    } catch {
      // Storage may be disabled; the badge still reflects the in-memory choice.
    }
  }

  return h('span', { 'data-dsh-env-switch': '', style: { position: 'relative', display: 'inline-block' } },
    h('button', {
      type: 'button',
      title: `${current.hint}\nClick to switch environment`,
      onClick: () => setOpen((value) => !value),
      style: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        height: '24px',
        padding: '0 8px',
        borderRadius: '6px',
        border: `1px solid ${current.color}`,
        background: 'transparent',
        color: current.color,
        fontSize: '12px',
        cursor: 'pointer',
        whiteSpace: 'nowrap',
      },
    },
    h('span', { style: { width: '6px', height: '6px', borderRadius: '50%', background: current.color } }),
    current.label),
    open
      ? h('div', {
        style: {
          position: 'absolute',
          top: '28px',
          right: '0',
          zIndex: 40,
          minWidth: '200px',
          padding: '4px',
          borderRadius: '8px',
          border: '1px solid var(--dsw-alias-border, rgba(127,127,127,0.25))',
          background: 'var(--dsw-alias-surface-1, Canvas)',
          boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
        },
      }, ENVS.map((env) => h('button', {
        key: env.id,
        type: 'button',
        title: env.hint,
        onClick: () => choose(env.id),
        style: {
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          width: '100%',
          padding: '5px 8px',
          border: 'none',
          borderRadius: '6px',
          background: env.id === active ? 'var(--dsw-alias-surface-2, rgba(127,127,127,0.14))' : 'transparent',
          color: 'inherit',
          fontSize: '12px',
          textAlign: 'left',
          cursor: 'pointer',
        },
      },
      h('span', { style: { width: '6px', height: '6px', borderRadius: '50%', background: env.color } }),
      env.label,
      h('span', { style: { flex: '1', textAlign: 'right', fontSize: '11px', opacity: 0.5 } }, env.id))))
      : null)
}

module.exports = {
  name: 'env-switch',
  inject: ['slots'],
  internals: { ENVS, readActive },
  apply(ctx) {
    ctx.slots.inject('conversation.session.header.actions', () => ctx.slots.register({
      name: 'conversation.session.header.actions',
      id: 'env-switch',
      order: 12,
      inject: () => ({}),
    }, EnvSwitch))
  },
}

      return module.exports
    },
  })
})()
