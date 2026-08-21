# common-base-framework · 访问日志统计分析工具 (log-stats)

> 华傲数据笔试考核项目（AI 辅助开发模式）
> 开发语言：JavaScript (Node.js) ｜ 编程智能体：Kilo Code ｜ 仓库：[flenck/common-base-framework](https://github.com/flenck/common-base-framework)

本仓库为华傲数据笔试考核（2026）的完整交付物，包含：

1. **完整 Git 提交历史**：11 轮开发 + 1 次分支合并，全程逐轮提交，保留分支修改历史（见 [Git 提交记录](#git-提交记录)）；
2. **标准化 JSONL 过程记录**：[AI开发考核_杜凡_日志统计分析工具.jsonl](./AI开发考核_杜凡_日志统计分析工具.jsonl)（11 轮，每轮与 commit 一一对应）；
3. **本 README**：完整描述开发过程，包括选题说明、提示词产生方法、JSONL 生成方法、过程中遇到的问题与解决方法。

---

## 一、选题说明

### 1.1 选题背景

考核要求自主选择一个小型实用开发题目。结合公司"数据"业务方向、岗位招聘要求（Linux 运维、容器技术）以及"可完整落地"的选题标准，我选择了 **"Nginx/通用访问日志统计分析 CLI 工具"**。

### 1.2 选题理由

| 考量维度 | 分析 |
| --- | --- |
| 实用价值 | 访问日志分析是数据平台/运维场景的高频需求，属于"数据处理程序"，贴合公司业务方向 |
| 难度适中 | 无外部服务依赖，核心是解析 + 统计 + 输出，可完整落地并演示 |
| 覆盖面广 | 一次开发覆盖：CLI 工具、文本解析、统计计算、容错处理、单元测试、Docker 容器化部署 |
| 可验证性 | 提供 300 行示例日志（`sample/access.log`），一条命令即可看到完整分析结果 |

### 1.3 功能清单

- 解析 **nginx combined 格式** 日志行，兼容 IPv4/IPv6、`-` 占位字段与末尾可选的 `$request_time` 扩展字段；
- 统计：总请求数、独立 IP 数、总流量、错误请求数与错误率、QPS（按日志时间跨度）、状态码分布、请求方法分布、Top N IP、Top N 路径、响应时延统计（avg / p50 / p95 / p99 / max）；
- 输出：人类可读中文文本报告（默认）或 JSON（`--json` / `--pretty`）；
- 容错：文件不存在/不可读（退出码 1）、参数使用错误（退出码 2）、非法日志行跳过并计数警告；
- 扩展：支持从标准输入读取（文件参数传 `-`），支持管道用法；
- 工程化：20 个单元测试（Node 内置 `node:test`，零第三方依赖）、Docker 镜像构建。

### 1.4 环境与运行

```bash
# 环境要求: Node.js >= 18 (本机验证版本 v26.7.0), 无需 npm install (零第三方依赖)

# 运行示例日志
node src/cli.js sample/access.log

# 输出 JSON 结果
node src/cli.js sample/access.log --json

# 指定 Top N
node src/cli.js sample/access.log --top 5

# 管道方式: 从标准输入读取
cat sample/access.log | node src/cli.js - --json

# 运行单元测试 (20 个用例)
npm test
```

文本报告输出示例：

```
========== 访问日志统计分析报告 ==========
  时间范围      : 2026-06-30T02:00:00.000Z ~ 2026-06-30T02:09:38.000Z
  总请求数      : 300
  独立IP数      : 10
  总流量        : 676 KB
  错误请求      : 41 (13.67%)
  QPS           : 0.519

-- 响应时延 (秒) --
  样本数: 300
  平均: 0.114   p50: 0.109   p95: 0.196   p99: 0.55   最大: 0.78

-- 状态码分布 --
  200: 249
  301: 10
  404: 26
  500: 15
  ...
```

### 1.5 Docker 部署（岗位要求：容器技术）

```dockerfile
# Dockerfile: node:22-alpine + 非 root 用户运行, 日志通过挂载卷传入
FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
RUN addgroup -S app && adduser -S app -G app && chown -R app:app /app
USER app
ENTRYPOINT ["node", "src/cli.js"]
CMD ["--help"]
```

```bash
docker build -t log-stats .
docker run --rm -v "$PWD/sample:/logs" log-stats /logs/access.log --json --top 5
```

（本机未安装 Docker，未做本地构建验证；Dockerfile 采用标准 Alpine + 非 root 安全模式，可直接在具备 Docker 的环境构建。）

---

## 二、提示词产生的方法

考核要求全程使用编程智能体（Kilo Code）辅助开发，提示词质量直接决定产出质量。我的提示词产生方法分为五步：

### 2.1 方法总览

1. **需求拆解（MECE 分层）**：把"做一个日志分析工具"拆成互不重叠、逐层递进的子任务：骨架 → 解析 → 统计 → 输出 → CLI 交互 → 测试 → 示例数据 → 容器化 → 审查纠错；
2. **单轮单一目标**：每轮只让智能体完成一个可验证的目标，避免多目标混在一个提示词里导致输出失控；
3. **给足上下文与格式约束**：明确输入格式（nginx combined）、期望输出结构、边界行为（解析失败返回 null 等），减少返工；
4. **先功能后工程化**：先跑通核心链路，再补测试、示例、Docker，最后做一轮专门"审核纠错"；
5. **每轮闭环验证**：每轮提示词之后，人工（考生）审核智能体产出 → 运行验证 → 通过后立即 git commit，形成"提示词 → 产出 → 验证 → 提交"闭环，保证 JSONL 与 commit 一一对应。

### 2.2 提示词清单（11 轮）

| 轮次 | 提示词主题 | 对应 commit |
| --- | --- | --- |
| 1 | 初始化仓库（.gitignore / README / first commit） | `f0ffb4e` |
| 2 | 项目骨架 + CLI 入口（读文件统计行数） | `becf968` |
| 3 | 日志行解析模块 parser.js（combined 格式 + request_time） | `396ef43` |
| 4 | 统计分析模块 analyzer.js（总量/IP/状态码/TopN/QPS/分位数） | `2a5e67f` |
| 5 | 报告输出模块 report.js（文本 / JSON） | `0b1b2f2` |
| 6 | CLI 完整实现（参数解析 / stdin / 容错退出码） | `49d1446` |
| 7 | 单元测试（node:test，19 个用例） | `5211490` |
| 8 | 示例日志与确定性生成脚本 | `8a82a89` |
| 9 | Dockerfile 容器化部署 | `9447841` |
| 10 | 代码审核与纠错（--top 校验 / 中文对齐 / 测试脚本） | `18bc11f` |
| 11 | 验收审查：补交被 .gitignore 误忽略的测试夹具文件 | `4497b76` |

完整提示词原文见 [JSONL 过程记录](./AI开发考核_杜凡_日志统计分析工具.jsonl) 的 `prompt_content` 字段。

### 2.3 审核与纠错方法

每轮产出必须经过"代码审核"才能提交：

- **运行验证**：真实执行 CLI，检查输出与退出码；
- **边界测试**：构造非法行、空文件、缺文件、非法参数等用例；
- **人工复核**：重点审查正则、时区换算、排序稳定性、JSON 序列化等易错点。

第 10 轮即专门的审核纠错轮，修复了 3 个审查发现的问题（详见 [问题与解决](#四过程中遇到的问题与解决方法)）。

---

## 三、JSONL 文件的生成方法

### 3.1 生成流程

考核要求的 JSONL 每行对应一轮智能体交互，且 `modify_diff` / `commit_hash` / `modify_time` 必须与 git 历史严格对应。为保证**零手工转录、可复现**，我编写了生成脚本 `scripts/gen-jsonl.js`：

1. **定义轮次映射**：`scripts/rounds.json` 中保存每轮的 `round_id`、`prompt_content`（提示词原文）与对应的 git commit 完整哈希；
2. **提取真实 diff**：`git show --format= <commit>` 提取该轮 commit 的完整 diff，作为 `modify_diff`（即智能体本轮改动的代码，逐字节取自 git 历史，不做任何手工修改）；
3. **提取提交元信息**：`git show -s --format=%ci <commit>` 得到该轮提交时间（格式化 `YYYY-MM-DD HH:MM:SS`），`git rev-parse --short=12` 得到短哈希；
4. **拼接输出**：按规范字段顺序（round_id / prompt_content / modify_diff / commit_hash / modify_time / agent_type / dev_language）逐行 `JSON.stringify` 输出，UTF-8 编码，无多余空行。

### 3.2 复现命令

```bash
node scripts/gen-jsonl.js   # 重新生成 AI开发考核_杜凡_日志统计分析工具.jsonl
```

### 3.3 格式合规性自查

- ✅ 每行一条独立 JSON，共 11 轮（round_id 1~11，唯一递增）；
- ✅ `modify_diff` 为每轮 commit 的真实 diff（`git show` 输出），非手工拼写；
- ✅ `commit_hash` 与 git 提交一一对应，可在仓库中直接追溯；
- ✅ `modify_time` 为对应 commit 的提交时间（`YYYY-MM-DD HH:MM:SS`）；
- ✅ 无空行、无注释、UTF-8 编码、字段名与考核规范完全一致。

---

## 四、过程中遇到的问题与解决方法

| # | 问题描述 | 根因分析 | 解决方法 |
| --- | --- | --- | --- |
| 1 | 日志行解析全部失败，返回 null | 编写的正则把 nginx combined 格式误认为 `IP user [时间]` 两个 token；实际格式为 `$remote_addr - $remote_user [$time_local]`，IP 与时间之间是 **"-" 和用户名两个 token**，共三段 | 修正正则，三个 `\S+` 段后再匹配 `[时间]`；补充注释说明格式，并用真实样例逐字段验证 |
| 2 | 示例日志 300 行全部无法解析 | 生成脚本两处错误：① 日志行缺少 nginx 的 `-` ident 字段；② 时间戳把 UTC 时刻（02:00）直接标注为 `+0800`，与墙钟时间矛盾 | 行格式改为 `${ip} - ${user} [...]`；时间格式化时先加 8 小时得到东八区墙钟时间再输出（UTC 02:00 → 北京时间 10:00） |
| 3 | `npm test` 报 MODULE_NOT_FOUND | Node 26 的 `node --test test/` 将目录当作模块加载（旧版 Node 目录参数行为已变化） | 测试脚本改为 `node --test`（自动发现 `*.test.js`），并在 CI 思路中保持显式 glob 可选 |
| 4 | `--top` 接受 0 / 负数 / 非数字 | 参数解析仅做了 `Number()` 转换，未校验合法性 | 增加正整数校验，非法时输出用法提示并以退出码 2 结束；补充 3 条测试用例 |
| 5 | 文本报告中文标签列不对齐 | `String.prototype.padEnd` 按字符数补齐，而 CJK 全角字符在终端占 2 列 | 实现按显示宽度补齐的 `padEnd`（CJK 区间按 2 列计），报告列对齐 |
| 6 | `.gitignore` 的 `*.log` 规则误伤示例日志 | 示例数据文件恰好以 .log 结尾 | 增加例外规则 `!sample/*.log`，示例数据纳入版本管理，运行日志仍被忽略 |
| 7 | 调试正则时误判为"Node 正则 bug" | 用简单字符串 `'a - b ['` 验证 `^(\S+)\s+\S+\s+\[` 失败，一度怀疑 V8 字符类异常 | 逐步隔离定位：实际是测试字符串第 3 个 token 后跟的是 `b` 而非 `[`，正则行为正常——教训：先核对输入数据再怀疑运行时 |

---

## 五、Git 提交记录

### 5.1 提交历史（完整保留，未做任何 squash / 改写）

```
* 558f09a docs: JSONL补充第11轮记录(夹具修复)并重新生成
* 4497b76 fix: 补交测试夹具文件(.gitignore的*.log规则误忽略)
* 0e7e46b docs: 完善README(选题/提示词方法/JSONL生成方法/问题与解决/使用说明)
* 724d549 docs: AI开发考核JSONL过程记录及可复现生成脚本
*   72e5b83 merge: 合并 feature/log-analyzer 分支到 main        ← 分支合并(保留历史)
|\
| * 18bc11f fix: 代码审核纠错(--top参数校验/中文对齐/npm test脚本)
| * 9447841 feat: Dockerfile容器化部署(非root用户运行)
| * 8a82a89 feat: 示例日志与确定性生成脚本
| * 5211490 test: 单元测试(解析/统计/CLI集成)全部通过
|/
* 49d1446 feat: CLI完整实现(参数解析/JSON输出/stdin/容错退出码)
* 0b1b2f2 feat: 报告输出模块(文本报告/JSON序列化)
* 2a5e67f feat: 统计分析模块
* 396ef43 feat: 日志行解析模块
* becf968 feat: 项目骨架与CLI入口
* f0ffb4e first commit
```

> 开发在 `main` 与 `feature/log-analyzer` 两个分支上进行：前 6 轮在 main 顺序提交，第 7~10 轮在功能分支完成，最后 `--no-ff` 合并回 main；第 11 轮为克隆验收发现的修复，直接在 main 提交。完整保留分支修改历史。

### 5.2 JSONL 与 commit 对应关系

每轮交互 → 一个 commit → 一条 JSONL 记录（`commit_hash` 字段可直接在仓库追溯），11 轮记录与 11 个提交一一对应，合并提交（`72e5b83`）不涉及智能体交互，故不产生记录。

---

## 六、项目结构

```
.
├── AI开发考核_杜凡_日志统计分析工具.jsonl   # 考核 JSONL 过程记录 (11轮)
├── Dockerfile                              # 容器化部署
├── README.md                               # 本文件 (开发过程说明)
├── package.json                            # 项目定义 (零第三方依赖)
├── sample/
│   └── access.log                          # 示例日志 (300行, 确定性生成)
├── scripts/
│   ├── gen-jsonl.js                        # JSONL 生成脚本 (可复现)
│   ├── gen-sample.js                       # 示例日志生成脚本 (可复现)
│   └── rounds.json                         # 轮次->提示词->commit 映射
├── src/
│   ├── cli.js                              # 命令行入口
│   ├── parser.js                           # 日志行解析
│   ├── analyzer.js                         # 统计分析
│   └── report.js                           # 报告输出
└── test/
    ├── parser.test.js                      # 解析模块测试
    ├── analyzer.test.js                    # 统计模块测试
    ├── cli.test.js                         # CLI 集成测试
    └── fixtures/access.log                 # 测试夹具
```

## 七、声明

本项目为个人独立完成的 AI 辅助开发考核作业，全程使用编程智能体辅助开发，所有代码均经过人工审核、验证与纠错后提交，开发过程完整记录于本仓库与 JSONL 文件中。
