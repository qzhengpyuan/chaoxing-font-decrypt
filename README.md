# 学习通字体解密（Chaoxing Font Decrypt）

源码仓库：<https://github.com/qzhengpyuan/chaoxing-font-decrypt>

当前发布版本：0.1.3（2026-12-30）

学习通的作业、章节测验与考试页面使用 `.font-cxsecret` 混淆字体：屏幕上文字显示正常，但 DOM 里是密文码点，选中复制得到的是乱码。本脚本在页面加载和动态更新时把密文还原成原文，并在 `copy` 事件中兜底解密选区，让复制结果正确。

## 安装

1. 浏览器安装 Tampermonkey 或 ScriptCat。
2. 打开构建产物 [dist/chaoxing-font-decrypt.user.js](https://github.com/qzhengpyuan/chaoxing-font-decrypt/raw/main/dist/chaoxing-font-decrypt.user.js)，按脚本管理器提示安装。
3. 刷新学习通作业、章节测验或考试页面。

如果同时装了其他学习通字体解密/强制粘贴脚本，先停用其中的字体解密功能，避免两个脚本重复替换。

## 覆盖范围

- 域名：`*://*.chaoxing.com/*`
- 页面：作业、章节测验、考试；只要页面带 `.font-cxsecret` 与 `font-cxsecret` 字体样式就会生效
- 同源 iframe（含多层嵌套）与页面后续动态插入的内容
- 复制：普通文本选区；输入框、文本域、`contenteditable` 由内置库跳过

## 工作方式

```
页面加载 ──► 解出 @font-face 内嵌 TTF ──► 字形轮廓匹配还原码点
          └─► 文本节点 / 属性值替换为原文，移除 .font-cxsecret
          └─► MutationObserver 监听后续内容，同源 iframe 递归处理
复制事件 ──► 若当前文档仍有 .font-cxsecret，先建表再改写 clipboardData
```

脚本本体是 `src/main.js`（包装层），核心解密库是内置的 [pp-font-decrypt 1.2.0](https://github.com/piaopiaosir/pp-font-decrypt)（MIT），以单个 `.user.js` 形式交付，运行时不发起网络请求。

解密完成后会清掉文档上的码点表，避免复制已还原文字时再次套用映射（例如把已经还原的「哪」再变成「过」）。

## 已知限制

学习通的加密只覆盖部分字符，而且密文码点可能与页面里的明文汉字重合。例如「哪」既可能作为明文出现，也可能被用作「过」的密文。同一页同时出现这两种情况时，学习通字体本身会把明文「哪」显示成「过」；DOM 和字体都无法区分这两个来源，脚本按字体还原后也只能得到「过」。这类字需要回原题核对，脚本不能可靠恢复。

## 开发

```bash
npm run build   # 生成 dist/chaoxing-font-decrypt.user.js
npm test        # 先构建，再跑元数据/许可/离线断言与包装层行为测试
```

版本号只在 `package.json` 维护，构建时注入 `@version`。

## 验证记录

2026-12-16 在 BrowserOS neo（`:99`，ScriptCat 1.5.2，用户本人登录态）实测：

2026-12-30 复测 28 题章节测验：旧版 0.1.2 选中「下列成果哪项是科赫的成就()」复制得到「下列成果过项是科赫的成就()」；清除文档码点表后 copy 事件不再改写，选区保持原文。0.1.3 修复此问题。该页 Q2 等题目因学习通明文「哪」与字体密文撞码，屏幕显示「过个」，属于已知限制。

- 课程「生化分离与分析技术」→ 章节测试「生物样品预处理-课堂知识回顾性测试」（21 题）。
- 未启用脚本时：题目 DOM 与剪贴板均为 `擳大肠擮菌中提取一种胞内表达擸重组酶…` 这类密文。
- 启用脚本后：`.font-cxsecret` 64 → 0，`window.__CX_FONT_DECRYPT__` 为 `{ ok: 1, failed: 0, mapped: 187 }`，页面文本与剪贴板均还原为「从大肠杆菌中提取一种胞内表达的重组酶…」。
- 从真实入口（课程 → 章节 → 章节测试）进入四层嵌套 iframe，最内层做题页同样解码成功，剪贴板内容正确。

规模测试（同一浏览器与脚本）：扫描 57 门在用课程的章节列表，52 门成功读取，筛出 14 门课的 81 个章节测验/测试条目；实际打开 77 个作业页：

- 47 个加密作答页全部解码成功：剩余 `.font-cxsecret` 0 个、未映射字形 0 个、失败 0 个，累计还原 3,741 个字形；从打开到完成解码平均 4.4 秒（含页面加载）。
- 29 个已批阅页只有 `.font-cxsecret` class 标记、没有字体样式；旧包装层会把它当密文并最多重试 21 次。已把触发条件改为同时要求 `.font-cxsecret` 节点与含 `font-cxsecret` 或 `@font-face`+base64 的 `<style>`；复测已批阅页不再调用解密、无诊断错误。
- 1 个空测验（教师未创建完成）、4 个讨论/PDF 条目没有作业 iframe，不计入解密测试。
- 复测加密页解码、动态插入节点的还原、已解码页面的复制结果均正常。

常规作业与考试列表补测（同一浏览器与脚本）：

- 扫描 57 门课的作业列表，共 135 个作业条目，其中 4 个未交；实际打开 4 个未交项和 1 个待批阅项：2 个作答页（`work/dowork`）与 3 个详情/预览页（`work/view` 或 `work/preview`）均无 `.font-cxsecret` 或加密字体，脚本状态保持 `{ ok: 0, failed: 0, mapped: 0 }`，无误触发。
- 只读扫描 57 门课的考试列表，13 门课显示考试条目，状态均为已完成/待批阅，未发现进行中或未交考试；未打开任何考试作答页。

未验证：考试作答页（未打开任何考试）；Tampermonkey（只测了 ScriptCat）；非 `chaoxing.com` 的学校自建域名；字体表部分缺字（本次样本未出现未映射字形）。

## 许可

本项目代码采用 MIT 许可，全文见 [LICENSE](LICENSE)。内置的 `pp-font-decrypt` 采用 MIT 许可，许可证全文见 [vendor/LICENSE-pp-font-decrypt.txt](vendor/LICENSE-pp-font-decrypt.txt)，原始文件 SHA-256 记录在构建产物头部与 `vendor/` 中。
