<!-- purpose: 模块清单与契约（Phase 1 实现后填详细契约） -->
创建时间: 2026-05-12 12:00:00
更新时间: 2026-05-12 12:00:00

# Modules

Phase 1 实现时按以下清单建模块；每个模块的 ①输入/输出契约 ②依赖 ③复用入口 在实现时回填。

## backend (FastAPI)

| 模块 | 职责 | 状态 |
| --- | --- | --- |
| config | 全局配置（vault 路径、IDE 列表、默认 backend） | 待实现 |
| scanner | 扫 SKILL.md frontmatter → SkillMeta | 待实现 |
| ops | enable / disable / install / uninstall（操作 vault 内 enabled/ 与 community/） | 待实现 |
| deliver | 投递层抽象：SymlinkBackend / CopyBackend → 各 IDE 目录 | 待实现 |
| detect | 客户端探测（which / config 目录存在性 / 版本号） | 待实现 |
| git_ops | submodule add/update / push / pull | 待实现 |
| reconcile | 现状收敛：扫描各 IDE 目录、对比 SSOT、给冲突列表 | 待实现 |
| api | FastAPI 路由聚合 | 待实现 |

## frontend (Next.js)

| 模块 | 职责 |
| --- | --- |
| `app/page.tsx` | skill 列表 |
| `app/skill/[name]/page.tsx` | skill 详情 |
| `app/clients/page.tsx` | 客户端绑定 + 投递状态 |
| `app/onboarding/page.tsx` | 首启收敛向导 |
| `app/settings/page.tsx` | vault 路径 / 默认 backend |

## 复用模块

暂无。若 Phase 1 抽出可复用的 frontmatter 解析或 git submodule 工具，可考虑提取到独立模块仓库。
