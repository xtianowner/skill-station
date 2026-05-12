<!-- purpose: 执行环境说明 -->
创建时间: 2026-05-12 12:00:00
更新时间: 2026-05-12 12:00:00

# Environment

## 执行面
- 主开发机：local Mac（macOS 15.5, darwin 24.5.0）
- Linux 实测：docker `python:3.12-slim` 容器（CI 或手动）
- Windows：experimental，不实测

## Python
- conda env name: `skill-station`
- Python 3.12
- backend 依赖：FastAPI / uvicorn / pydantic / GitPython

## Node
- 24.x（nvm 管理，与本机 Codex/Claude CLI 同源）
- 前端：Next.js 15（App Router） + Tailwind 4 + shadcn/ui

## 端口
- backend：默认 7321
- frontend：默认 7322（dev）
- 冲突时自动 +1 直到可用

## 不使用
- 不使用 conda 以外的 Python env 管理器
- 不使用 yarn / pnpm，统一 npm
