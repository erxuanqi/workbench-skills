# Workbench Skills · 中文产品与研究工具箱

改完问卷，怎么知道反向题有没有算反？游戏在手机上能看到按钮，为什么点不到？公开 Notebook 时，输出里还留着哪些样本？

这里有七个独立的 Codex 技能。每个目录包含中文操作指南、一份合成输入、一个只读检查器和一组行为测试。即使不用 Codex，也可以直接在终端运行。

*Seven standalone Codex skills for product research, game QA and publishing. Local Node.js checks, synthetic fixtures and tests. No API keys or npm packages required.*

## 按任务选择

| 给 Codex 的任务 | 技能与示例 | 你会得到什么 |
| --- | --- | --- |
| 检查小屏上的双任务界面和按钮误触 | [wechat-touch-regression](skills/wechat-touch-regression/) · [输入](skills/wechat-touch-regression/examples/demo.json) | 安全区冲突、漏测控件、预期与实际触点差异 |
| 旧版存档读入后，重复交付会不会多发奖励 | [quest-save-regression](skills/quest-save-regression/) · [输入](skills/quest-save-regression/examples/demo.json) | 首次偏差、资源变化、存档隔离与耗时 |
| 改了两道反向题，验证计分和中间区间 | [questionnaire-score-check](skills/questionnaire-score-check/) · [输入](skills/questionnaire-score-check/examples/demo.json) | 合成答卷、理论分数、边界与实测差异 |
| 比较高低星评论里的订阅问题 | [review-ux-audit](skills/review-ux-audit/) · [输入](skills/review-ux-audit/examples/demo.json) | 多标签命中数、组内分母与百分点差 |
| 复盘首轮试用，区分未到场和中途放弃 | [pilot-funnel-review](skills/pilot-funnel-review/) · [输入](skills/pilot-funnel-review/examples/demo.json) | 逐步流失人数、完成率和预设目标达成情况 |
| 检查 Jupyter 笔记本里保存的表格和附件 | [notebook-public-check](skills/notebook-public-check/) · [输入](skills/notebook-public-check/examples/demo.json) | 单元位置与待人工核对的项目，不复述具体值 |
| 渲染前找到断帧、字幕越界和缺失的署名 | [storyboard-preflight](skills/storyboard-preflight/) · [输入](skills/storyboard-preflight/examples/demo.json) | 时间轴问题及需补证的素材记录 |

## 一分钟试用

准备 Node.js 18 或更新版本。在仓库根目录执行以下命令，第一条检查合成试用数据，第二条运行所有示例及测试。

```sh
node skills/pilot-funnel-review/scripts/check.mjs skills/pilot-funnel-review/examples/demo.json
node verify.mjs
```

示例中邀请了 12 人，10 人到场，9 人开始，8 人独立完成。全程完成率是 8/12，开始后的独立完成率是 8/9。完成者中有 6 人理解了结果，6/8 低于事先约定的 80%。下一次可以只改结果说明，请参与者用自己的话复述，再用同样的标准观察。

## 安装到 Codex

```sh
git clone https://github.com/erxuanqi/workbench-skills.git
cd workbench-skills
node install.mjs --all
```

只需要一两项时，把最后一行换成 `node install.mjs review-ux-audit notebook-public-check`。不加参数只列出可选项。安装器复制到 `$CODEX_HOME/skills`，未设置时使用用户目录下的 `.codex/skills`。遇到同名目录会跳过。也可以手动复制单个技能目录，分发时请保留 [MIT 许可](LICENSE)。

在新会话中试试这两句。

> 用 $questionnaire-score-check 对照问卷规范生成临界值，跑实际计分函数，把第一处分歧定位到题目和维度。

> 用 $notebook-public-check 检查 analysis.ipynb 中的输出、附件和本机路径，按单元号列出需复核的项目。

## 如何读结果

先保留原始记录，按对应示例制作本地输入。只有 Notebook 检查器直接读取 nbformat 4 文件。其余工具需要相应的规则或测量记录，示例通过仅说明工具能处理该样例。不要把示例数值当作真实试用证据。

- 触控和存档工具核对已采集的交互，真机体验需要另行观察。
- 问卷检查数学计分，量表信效度需要独立的研究证据。
- 评论标签属于提及统计，试用比例依赖明确的分母。
- 笔记本和分镜工具提示复核线索，最终还需确认隐私边界和素材使用权。

欢迎通过 Issue 提交最小复现。请使用虚构数据，附运行版本、预期和实际输出，不要上传真实答卷、评论原文或账号信息。
