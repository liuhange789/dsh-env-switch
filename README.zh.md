# 多环境切换 — 多套配置，一句话切换

零配置 · 不存密钥 · 离线可用 · 零依赖

- 每套配置保存：服务商、接口地址、默认模型、系统提示词，以及**存放 API Key 的环境变量名**
- `env_use`（或 `/env use <id>`）一键切换，记录当前激活配置并告诉你需要设置的值
- 支持排序（置顶 / 置底 / 上移 / 下移）、删除、JSON 导入导出
- 拒绝存密钥：如果 `keyEnv` 看起来是真 Key（`sk-…`），插件直接拒绝保存

DSH ≥ 0.2.0 · 任意模型 · 离线可用 · MIT

## 安装

```bash
dsh plugin --profile web add dsh-env-switch
```

然后说“切到我的 OpenRouter 配置”，或输入：

```text
/env list
/env use deepseek-default
/env current
```

## 工具与命令

| 工具 | 作用 |
| --- | --- |
| `env_list` | 列出配置并标出当前激活项（首次使用自动写入 DeepSeek 与本地 Ollama 两套默认） |
| `env_save` | 新建或更新配置 |
| `env_use` | 切换激活配置并展示改动项 |
| `env_delete` | 删除配置 |
| `env_move` | 排序：`top`、`bottom`、`-1`、`+1` |
| `env_export` / `env_import` | JSON 导出导入（合并或替换） |
| `/env [list\|use <id>\|current\|delete <id>\|export]` | 命令行入口 |

## 说明

- `dsh` >= 0.2.2-rc.5 < 0.3.0，Node >= 20，MIT；零依赖、不联网；数据在 `<工作区>/.dsh/env-switch/envs.json`
- 本插件只管理配置元数据，不会改写你的 shell 环境，也不会自己调用模型接口；它会告诉你当前配置用哪个环境变量、哪个地址和模型

---

如果它省去了你手改配置文件的麻烦，欢迎在 [github.com/liuhange789/dsh-env-switch](https://github.com/liuhange789/dsh-env-switch) 点一个 ⭐。

[English](./README.md)