---
name: questionnaire-score-check
description: 为等权整数问卷生成合成答卷，逐题检查正反向计分、维度原始总分、中间带边界、漏答与非法输入。适合网页与小程序共享计分函数的回归。
---

# 问卷计分边界测试

## 冻结规则

从题本或产品规范独立提取版本、最小值、最大值、题目 ID、方向和分段。不要从待测计分代码复制阈值充当依据。题目顺序可变时按 ID 回传。仅用合成答卷，不写入真实用户历史。

[示例配置](examples/demo.json) 适合所有题都必答、采用同一连续整数等级、每题仅属于一个维度且等权求和的模型。每个维度的 direct 与 reverse 是正向与反向题 ID 数组，允许其中一组为空。middle 是包含两端的中间带总分区间。反向得分为最小值加最大值减原回答。低于中间带记 low，高于记 high，其余记 middle。若有加权、缺失插补、常模或跳题规则，另按原题本实现，不能套用此模型。

## 接入待测函数

1. 运行脚本得到 cases，每条含 name、answers、expected。首轮只有生成结果，compared 为 0。先手算一个正向端点和一个反向端点。总分边界样例按目标总分反推，其他维度维持中间带。逐题探针用于定位错向和漏项。漏答及越界例要求拒绝计分。
2. 用真实入口逐条运行，保留原始结果。把输出映射到相同结构，每条有效结果含 valid 为 true、scores 与 bands。无效答卷仅在产品明确拒绝时映射为 valid 为 false。崩溃与超时单列失败。禁止把 expected 当实测数据。可在项目的 Node 测试中接入以下片段，先把导入路径替换为技能路径，并实现 runProduct 适配器。

```js
import { check } from './scripts/check.mjs';
const observed = {};
for (const { name, answers } of check(spec).cases) {
  observed[name] = await runProduct(answers);
}
const report = check({ ...spec, observed });
if (report.failures.length) throw Error(JSON.stringify(report.failures));
```

3. 也可把 observed 对象加到原配置再跑命令。核对 compared 数等于生成数且 failures 为空。跨端时分别对照同一题本。若产品要求任一维居中就不输出唯一类型，另查结果页与分享卡。区分全同答提示和漏答拦截，确认改答与返回上一题会刷新得分。

交付题本版本、平台、首个失败样例与预期和实际差值。通过只表示符合设定规则，不能据此声称问卷已获得信效度验证。

## 本地验证

在技能目录运行，使用 Node.js 18+，无需安装依赖。

```sh
node scripts/check.mjs examples/demo.json
node --test scripts/check.test.mjs
```

将示例路径换成待检 JSON。命令只读文件，向标准输出写 JSON。退出码 0 表示检查通过，1 表示发现偏差，2 表示输入有误。合成示例仅用于自检。
