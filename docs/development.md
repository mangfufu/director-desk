# 本地开发与构建

[返回项目介绍](../README.md)


准备 Node.js 24+ 和 npm：

```bash
git clone https://github.com/mangfufu/director-desk.git
cd director-desk
npm ci
npm run dev
```

按终端显示的地址打开网页。要启动 **Electron 桌面开发版**（包含内置 AI、MCP 和桌面文件功能），执行：

```bash
npm run desktop:dev
```

这个命令复用 `desktop:prepare`，先构建网页与桌面载荷，再复制到独立的 `tmp/desktop-runs/run-*` 目录启动 Electron，无需制作安装包。每个进程使用自己的运行副本，重新准备或打包不会删除已打开测试版的延迟加载资源；退出后自动删除该副本，用户配置仍保留。Windows、macOS 和 Linux 使用同一命令。首次使用需安装本机 Chrome/Chromium，或通过 `CHROME_PATH` 指定浏览器可执行文件路径。

开发版默认将配置、会话和自动恢复数据保存在 `.local/desktop-dev-profile/`，与安装版分开，重启后保留。源码修改后重新运行 `desktop:dev`；此入口不提供热更新。如果没有改代码，只想再次打开已经准备好的版本，可以运行：

```bash
npm run desktop:start
```

可通过 `npm run desktop:dev '--' --remote-debugging-port=9222` 传入 Electron 调试参数；网页开发仍使用支持热更新的 `npm run dev`。

首次运行测试，先准备公开测试素材（固定版本、校验下载内容并自动解压）：

```bash
npm run test:assets
npm test
```

素材只保存在不入库、不打包的 `test-assets/external/`，已有校验通过的文件可离线复用。来源、许可文件与 SHA-256 见 `scripts/test-asset-sources.json` 及素材目录；缺少素材时测试会明确提示，不会静默跳过。无需测试时，启动和构建软件不需要下载这些素材。

验证后构建网页或 Windows 安装包：

```bash
npm run build
npm run desktop:pack
```

macOS（Apple Silicon）构建 DMG：

```bash
npm run desktop:pack:mac
```

网页产物位于 `dist/`，桌面交付文件位于 `release/`（Windows 为 `DirectorDesk-Setup-<版本>.exe`，macOS 为 `DirectorDesk-<版本>-arm64.dmg`）。桌面构建使用本机 Chrome，可通过 `CHROME_PATH` 指定浏览器。macOS 包未做签名和公证，首次打开如被 Gatekeeper 拦截，请右键点击应用选择“打开”；macOS 版暂不支持应用内自动更新，请从发布页下载新版本。

发布 Windows GitHub Release 时，将构建生成的 `release/latest.yml` 与同版本安装包一起上传，保留文件名。更新客户端按清单校验下载包；缺少清单的历史 Release 仍可检测版本并打开下载页。

### Linux / WSL 验证

在 Linux 文件系统中的独立目录执行 `npm ci`，不要与 Windows 共用 `node_modules`。运行 `npm run desktop:pack:linux` 生成 x64 AppImage、tar.gz 和 `latest-linux.yml`。AppImage 添加执行权限后直接启动，支持检查、下载及重启更新；请放在用户可写目录。tar.gz 解压后运行 `./DirectorDesk`，此格式仍需手动更新。

Linux 与 Windows 共用更新界面和版本规则。官网 Linux 更新目录为 `https://bigthat.me/updates/linux-x64/`；GitHub Release 需同时上传 `DirectorDesk-<版本>-linux-x64.AppImage`、tar.gz、`latest-linux.yml` 及校验文件。缺少 Linux 更新资产时只提供下载页，不下载 Windows 安装包。旧 Linux 配置中的官方 Windows 地址会迁移，用户自定义地址保留。

`node scripts/prepare-linux-update.mjs` 校验构建输出并暂存到 `output/linux-update`，不发布。正式发布时可用第二个位置参数指定官网的 `.local/update-server/public/linux-x64`（第一个位置参数为 `release`）；元数据最后切换。官网服务需包含 Linux 下载路由。不要以测试包覆盖已发布的同版本。

WSL 2 验证使用 Ubuntu 24.04 和 WSLg。除 GTK、NSS 等 Electron 运行依赖外，AI 密钥与 MCP 凭据需要可用的桌面密钥环及 D-Bus 会话（如 GNOME Keyring）。无密钥环时不应以明文保存替代。若 NVIDIA 显卡在 WSL 中被误选为 llvmpipe 软件渲染，可在本次启动时设置 `GALLIUM_DRIVER=d3d12 MESA_D3D12_DEFAULT_ADAPTER_NAME=NVIDIA`，不把此配置写成其他 Linux 机器的默认值。

WSLg 手动拖动诊断记录到鼠标按下／松开使用 `pointerId=1`，中间移动却是 `pointerType=pen,pointerId=2`，造成时间轴只在松手更新。主进程仅在 WSL 桌面启用对应输入兼容；没有独立按下的主指针移动可继续当前鼠标拖动，真正另行按下的笔／触屏仍隔离，其他环境保持严格匹配。`node scripts/verify-timeline-insertion-desktop.mjs` 包含这一事件序列的回归检查，验证松手前时间码与 3D 重绘、无关触控事件隔离及松手／失焦清理；已在 Windows 和 WSL Electron 中验证，不代表所有 Linux 输入设备已实测。

复用 `npm test`、`node scripts/verify-context-menus-desktop.mjs` 和 `node scripts/test-mcp-files-desktop.mjs`，分别检查共用逻辑、桌面交互及 MCP 文件和视频流程。打包后运行 `node scripts/verify-linux-package.mjs`，验证 Linux 可执行文件、WebGL、密钥环、MCP 和更新模式。WSL 验证不代表其他发行版、桌面环境和原生显卡驱动均已验收。

2026-10-18 在上述 WSL 环境验证：561 项自动测试全部通过；桌面右键、分割、撤销、MCP、工程保存与打开、OBJ 与动作导入、普通 MP4 和批量深度视频导出通过。测试使用独立工程、D-Bus 会话及密钥环，不使用真实模型 API 或用户配置。

同日在隔离目录中以两个 AppImage 测试版本完成 `0.5.0 → 0.5.0.1` 真实升级，覆盖界面下载、损坏包拒绝、网络错误重试、目录权限检查、取消、替换及重新启动。新进程 MCP 报告 `0.5.0.1`，工程文件、编辑设置、对话记录和 MCP 配置保留；这两个版本号仅用于测试，未发布。复现命令：`node scripts/test-linux-update.mjs <旧 AppImage 路径> <包含新 AppImage 与 latest-linux.yml 的目录>`，需 OpenSSL、可用桌面密钥环和 WSLg/Linux 桌面。测试仅为临时本机 HTTPS 服务信任其生成的证书，不改变产品证书验证。

从 0.4.8 起支持四段修订号，例如 `0.4.8.1`。三段版本在 `package.json` 的 `version` 与 `shortVersion` 中填写相同值；四段版本使用 `version: "0.4.8+revision.1"`、`shortVersion: "0.4.8.1"`，以兼容 npm 和 Electron。界面、安装包文件名与 GitHub 标签使用四段版本；构建生成的更新清单保留原样即可。更新按四段数字比较，`0.4.8 < 0.4.8.1 < 0.4.9`；早于 0.4.8 的客户端需先升级到 0.4.8。

| 目录 | 内容 |
| --- | --- |
| `src/` | 场景、编辑器、动画、渲染和共用自动化工具 |
| `desktop/` | 桌面入口、AI 协议、MCP 服务和更新客户端 |
| `skills/director-desk/` | 技能说明与离线工程工具 |
| `scripts/`、`tests/` | 构建与验证工具 |

## 当前开发

2026-10-27 确认的新一轮工作见[制作效率与扩展开发计划](制作效率与扩展开发计划.md)：复杂工程性能、时间轴一致性、动作适配、AI 修改反馈、跨平台稳定性、镜头联系表、局部预览缓存与构图辅助线。各项状态和验收分别记录，不视为已发布功能。

动作库现位于左侧“动作”页，支持分类、搜索，以及将内置／用户收藏动作拖入人物动作轨道。可在右侧继续调整原有动作参数，用户动作导入和映射仍使用“导入 / 管理”。轨道拖动与动作库拖入按鼠标所在的片段左／右半边插在前／后，冲突片段保持时长向后让位；多选保持时间偏移；实块跟随鼠标，虚影与插入线显示落点，空隙按鼠标位置判断、分界线提供 8px 吸附范围。预览不修改工程、不移动原轨道，也不重复采样 3D 动作，松手一次提交、一次撤销。UI 共用 `src/editor/timeline-insertion.ts`；MCP／离线 `motion` 仍按明确时间找空位，精确重排可用 `clips`／`path.sections` 补丁，不添加指针语义或工程字段。启动开发服务后运行 `node scripts/verify-motion-library.mjs` 与 `node scripts/verify-timeline-insertion.mjs`（默认端口 5178，可通过 `DIRECTOR_URL` 指定），验证原有资源、播放、缩放滚动以及前后插入、多选、撤销取消；截图位于 `output/playwright/`。

文件交互已统一：桌面保存绑定当前工程路径，另存为使用 `Ctrl/⌘+Shift+S`；文件路径和保存点属于本机会话历史，不写入 `.director`。撤销跨工程操作时一并恢复文件关联，恢复副本单独保存路径与未保存状态。MCP 打开／导出工程复用同一保存状态。

桌面视频导出与 MCP 共用 `src/files/desktop-output.ts` 分块原子写入；取消清理未完成文件，重试跳过同一工程版本、规格及目标目录下已完成的视频。导出偏好仅存本机。`tests/document-file-state.test.ts`、`tests/export-retry.test.ts` 和 `scripts/test-interactions-desktop.mjs` 验证这些流程。

当前源码新增对象编组、对齐与阵列、用户布景库，使用入口、共用契约及验证方式见[布景编辑与复用](staging-workflow.md)。已包含在 0.4.11 版本中。
新增人形动作与可选通用物理，见[物理与动作](physics.md)。23 个默认人形动作使用 `src/assets/authored-human-actions.ts` 的手工关键姿态，已替换原默认成品曲线与公式动作；原有动作素材库和导入功能仍保留。关节节点在布景窗口选择及旋转，右侧三轴偏移使用共用 pose/poseKeys，保持旧单轴工程兼容。`node scripts/verify-human-actions.mjs` 生成全部基础动作的真实渲染检查图，并验证多种人形随机跳帧；`node --experimental-strip-types --test tests/physics.test.ts` 验证共用数据与求值，`node scripts/verify-physics.mjs` 验证界面和导出，`node scripts/test-physics-desktop.mjs` 验证隔离桌面配置与真实 MCP。

人物曲面由 `src/assets/human-surfaces.ts` 的平滑截面生成；骨架与接拍节点路径保持兼容。手工动作通过 `src/animation/authored-curve.ts` 的五次 Hermite 曲线匹配关键帧速度与加速度。衔接期间继续求值前一个动作，不能改成定格姿态后再混合。`tests/human-motion-quality.test.ts` 检查曲线与实际骨骼速度、衔接边界、轮廓法线及模型成本；`node scripts/verify-human-motion-playback.mjs` 逐帧检查 23 个动作并生成完整 60fps 播放视频，输出保存在非发布目录。
## 官方 Skill 独立更新

AI → 技能中的“检查技能更新”和“更新技能”独立于软件更新。0.5.6.1 起读取 main 分支的 `src/automation/builtin-skill-current.json`。原地址 `src/automation/builtin-skill.json` 为 0.5.6 提供兼容包，其中完整导演指南附在提示词说明内。本机更新保存在用户配置目录的 `skills/official.json`，不覆盖自定义技能、工程或对话。MCP、内置助手及渲染端帮助共用生效版本；保留会话在下一次任务读取新版核心说明，同版不重复注入。

发布技能说明修改时，提高 `skills/director-desk/version.json` 的版本，运行 `node scripts/build-offline-skill.mjs`，将说明、版本文件及生成的 JSON 一起提交。未发布的同一批修改可沿用版本，已发布版本不可换内容。`releaseVersion` 按数字比较，`version` 为说明与契约的内容散列。工具契约匹配时可以独立安装并增加 Markdown 附件；工具契约变化随软件更新。兼容包仅在能够沿用 0.5.6 工具契约时生成。

客户端只下载经过校验的说明 JSON，不下载脚本。校验失败、断网或写入失败保留现有版本；重启选用兼容的新版本，损坏副本回退内置版本。已安装在外部 Agent 目录的离线技能不会被自动覆盖。

验证：`tests/official-skill.test.cjs`、`tests/ai-host.test.cjs`，以及 `npm run desktop:prepare` 后的 `node scripts/test-skills-desktop.mjs`。桌面检查使用隔离配置和模拟更新内容，覆盖真实更新按钮、MCP、渲染端版本、重启及自定义技能。

## Linux 图形回退与 AppImage 目录检查

Linux 启动时允许 Chromium 使用内置 SwiftShader 回退；不强制切换 GPU 后端，不关闭沙箱，显式 `--disable-software-rasterizer` 仍生效。软件渲染用于无法创建硬件 WebGL 的环境，复杂工程性能仍取决于 CPU。启动语言和图形失败页继续独立初始化。

2026-11-13 按 AppImage 目录仓库 `12de5f17545ffff1e7484c6047b84902f3b9971c` 的检查脚本核对：下载／SquashFS 挂载／图标与条目名称／窗口存活、空白画面、错误文字及默认语言会影响检查；文件名带 `linux`、深色主题与使用系统 glibc 本次不是失败原因。深色警告仍可能需要维护者人工审阅，不等于自动收录。

本机 Ubuntu 24.04/WSL、Xvfb 800×600、IceWM，实际 AppImage 不传外部图形参数，从独立空配置启动，约 2 秒进入英文编辑器；验证三维像素和视频反推入口。原版 `check-screenshot.sh` 检查窗口及全屏截图均退出 0，只有深色警告。另以发行版 Firejail 0.9.72、`--noprofile --net=none --appimage` 启动，截图检查同样退出 0。线上使用 Ubuntu 22.04 和其固定 Firejail 构建，本机结果不代替远端 CI。日志和截图集中于 `tmp/optimization-20261113/appimage/`，Linux 测试包在 WSL 的 `/home/staya/.cache/director-optimization-20261113/`，未上传测试安装包。

重复验证：在 Linux/Xvfb + IceWM 会话中运行 `node scripts/verify-appimage.mjs <AppImage 路径>`；可用 `DIRECTOR_CHECK_OUTPUT` 指定输出目录。该脚本不添加图形启动参数，检查英文、真实三维画面、页面打开及页面异常。截图再交给对应版本的上游检查脚本；不要直接在工作环境运行会改写系统目录的整个上游 worker。

## 界面语言

首次启动用系统语言选择中文或英文，已有手动选择优先。Linux 按 LC_ALL、LC_MESSAGES、LANG 的顺序读取，其他系统使用 Electron locale；非中文回退英文。共享规则位于 `src/i18n/initial-language.ts`，桌面构建将其打入 `language.cjs`，不得在发布包中直接引用源码路径。

界面语言在 `src/i18n/` 维护：内置文案按完整标签匹配，动态标签用明确的占位格式；新功能应补齐英文术语。界面层保留原文以支持即时往返切换，不修改输入值、option 的 value、工程数据或 MCP 协议。用户名称与第三方内容使用 `data-i18n-ignore`；动态标题应仅翻译固定部分。桌面原生弹窗使用 `desktop/language.cjs`，与界面选择同步。

验证：`node --experimental-strip-types --test tests/locale.test.ts`；开发服务器上运行 `node scripts/verify-language.mjs`；`npm run desktop:prepare` 后运行 `node scripts/verify-language-desktop.mjs`。后者使用隔离配置并检查原生弹窗参数，不操作用户工程或发起模型请求。


### 镜头数值控件与平面样式（2026-10-28）

- 镜头区焦距、对焦距离、景深虚化采用小旋钮与可输入数值组合。焦距/距离使用对数拖动；Shift 细调，Esc 取消，支持键盘方向键。
- 复用 live-fields 预览与历史事务，整次拖动只有一个撤销记录；已有通道按当前帧编辑，不覆盖其他关键帧。希区柯克变焦与对象对焦控制对应参数时禁用冲突控件。未增加工程字段，也不将虚化强度标为物理光圈。
- 去除面板、菜单、对话框和拖放浮层的装饰阴影，保留网格、颜色边界和选区轮廓等功能提示。
- 行为验证：`node scripts/verify-numeric-dials.mjs`；工作区回归沿用 `verify-workbench.mjs` 和桌面驱动。


### 统一窗口控制（2026-10-28）

- 桌面窗口使用应用内最小化、最大化/还原和关闭按钮，与标题栏等高、贴齐右边缘；页面标签选中背景覆盖整个标签区域。
- 通过已有受信任桌面 IPC 的固定窗口指令调用 BrowserWindow；关闭仍调用 close，保留未保存工程处理，禁止直接 destroy。
- 最大化与全屏状态订阅窗口事件同步图标。标题栏保留拖动区域，菜单与按钮不参与拖动。
- 桌面回归检查按钮边界、指令白名单与可取消的 close 事件；隐藏测试窗口中的最大化/最小化采用替身，不能据此声称 macOS/Linux 原生窗口管理已实测。
