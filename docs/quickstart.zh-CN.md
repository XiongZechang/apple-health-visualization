# 快速开始

这个仓库是一个本地优先的 Apple Health 数据分析工具。

## 1. 安装依赖

```bash
pnpm install
```

## 2. 放置你的数据

把 iPhone 导出的健康数据放入 `./data`：

- `导出.xml` 或 `export.xml`
- 可选：`workout-routes/*.gpx`
- 可选：`electrocardiograms/*.csv`

## 3. 生成本地分析产物

```bash
pnpm ingest --input ./data --output ./.apple-health
```

## 4. 启动网页

```bash
pnpm dev --data ./.apple-health/generated
```

## 5. 可选：生成大模型报告

```bash
cp llm.config.example.json llm.config.json
pnpm report --data ./.apple-health/generated --config ./llm.config.json
```

报告只做趋势总结和建议，不提供医疗诊断，输出中会包含 `not medical advice` 提示。

