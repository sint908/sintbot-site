// sintbot.com — vanilla JS for reveal-on-scroll, copy buttons,
// per-element reveal delays and EN/zh-CN i18n.
(function () {
  "use strict";

  const prefersReducedMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 0) i18n ----------------------------------------------------------------
  // Code blocks, command names and identifiers stay English in both modes.

  // sintbot version — single source of truth for the version shown in the setup
  // section and the JSON-LD softwareVersion. Mirror of the latest npm release;
  // keep this aligned with the versioned installation guide.
  // Bump this one line only, then run scripts/build-zh.mjs.
  const VERSION = "1.6.8";

  const translations = {
  "nav.install": {en:"Install",zh:"安装指南"},
  "nav.usage": {en:"Usage",zh:"使用说明"},
  "nav.changelog": {en:"Changelog",zh:"更新记录"},
  "install.usage": {en:"Read the usage guide",zh:"阅读使用说明"},
  "install.guide": {en:"Install",zh:"安装指南"},
  "nav.features": {"en": "Features", "zh": "功能"},
  "features.kicker": {"en": "MORE THAN A CHAT REPLY", "zh": "从对话到完整的工作流程"},
  "features.h": {"en": "Code, design and manage<br><em>in one project</em>", "zh": "<span class=\"zh-title-line\">代码、设计与项目管理</span><span class=\"zh-title-line\"><em>同一套工作流</em></span>"},
  "features.lede": {"en": "Connect the channels, tools and routines your team uses, with the project as the shared context.", "zh": "把团队的聊天平台、设计工具和日常任务接到一起，围绕同一个项目持续协作。"},
  "features.1.h": {"en": "Your channels, connected", "zh": "接入团队的项目群"},
  "features.1.p": {"en": "Work from your existing group chats through outbound long connections. Share files and images, and see task progress and results in the conversation.", "zh": "通过长连接接入现有群聊，免公网 IP。在对话里发图、传文件，查看任务进度与结果。"},
  "features.1.feishu": {"en": "Feishu", "zh": "飞书"},
  "features.1.slack": {"en": "Slack", "zh": "Slack"},
  "features.2.h": {"en": "Design from screenshots", "zh": "按截图和标注做设计"},
  "features.2.p": {"en": "Work from your project’s visual style to build interfaces and images. Send annotated screenshots, revise from comments and get results back as images and files.", "zh": "沿用项目现有风格制作界面和图片；把参考图或标注好的截图发到群里，按评论迭代，结果以截图和文件发回群里。"},
  "features.3.h": {"en": "One console for your projects", "zh": "一个控制台管理所有群"},
  "features.3.p": {"en": "Review group activity, running tasks and queues in one place. Configure models, permissions and plugins for each project.", "zh": "集中查看各群忙闲、实时活动、运行任务和消息队列；按项目管理模型、权限与插件，随时查看进度或停止任务。"},
  "features.4.h": {"en": "Schedule routine tasks", "zh": "定时提醒与自动任务"},
  "features.4.p": {"en": "Schedule one-off or recurring reminders, agent tasks and scripts. Have checks and reports return to the channel at the right time.", "zh": "安排一次性或周期性的提醒、助手任务和脚本，让日常检查、数据汇总和报告按时回到项目群。"},
  "features.5.h": {"en": "Permissions for each group", "zh": "权限按群配置"},
  "features.5.p": {"en": "Choose read-only, developer or full-trust permissions and configure allowed tools. Mask secrets in outgoing messages and manage personal-data handling per group.", "zh": "按群选择只读、开发或全信任权限，配置允许使用的工具。消息发出前遮盖密钥，个人信息的处理方式按群设置。"},
  "features.6.h": {"en": "Take over for sign-in", "zh": "登录时接管浏览器"},
  "features.6.p": {"en": "When a browser task needs sign-in or verification, open its takeover card on your phone or computer. Complete the step yourself, then let the agent continue.", "zh": "浏览器任务遇到登录或验证时，群里会给出页面截图和接管入口。用手机或电脑完成操作后，助手沿用登录状态继续工作。"},
  "flow.ui.task": {"en": "Project channel · example", "zh": "项目群 · 示例"},
  "flow.ui.ask": {"en": "Update the homepage. Keep the current look.", "zh": "调整首页，沿用现在的视觉风格。"},
  "flow.ui.context": {"en": "Reference attached", "zh": "已附参考图"},
  "flow.ui.received": {"en": "Working in this project", "zh": "正在项目中处理"},
  "flow.ui.routes": {"en": "Agent → model", "zh": "执行器 → 模型"},
  "flow.ui.result": {"en": "Back in the group · example", "zh": "回到群里 · 示例"},
  "flow.ui.changed": {"en": "Homepage updated", "zh": "首页已更新"},
  "flow.ui.checked": {"en": "Mobile layout checked", "zh": "手机布局已核对"},
  "flow.ui.saved": {"en": "Project notes updated", "zh": "项目记录已更新"},
  "meta.title": {
    "en": "SintBot | Slack & Feishu × Claude Code / Codex",
    "zh": "SintBot｜飞书、Slack × Claude Code / Codex"
  },
  "meta.description": {
    "en": "SintBot is a free, open-source personal AI agent on your own computer. Message it in Slack or Feishu and it works with Claude Code or Codex, alone or in a team channel.",
    "zh": "SintBot 是跑在你本地电脑上的免费开源 AI 助理：在飞书或 Slack 里交代一句，本机的 Claude Code / Codex 就开工。一个人用或进项目群都行，模型可选 GPT、Claude、GLM、DeepSeek、MiniMax、Kimi，项目文件与共享记忆留在本机。"
  },
  "meta.ogAlt": {
    "en": "SintBot — project channels, Claude Code and Codex, local project files",
    "zh": "SintBot｜飞书、Slack × Claude Code / Codex，项目记忆延续"
  },
  "nav.platforms": {
    "en": "How it works",
    "zh": "工作方式"
  },
  "nav.models": {
    "en": "Models",
    "zh": "模型"
  },
  "nav.console": {
    "en": "FAQ",
    "zh": "常见问题"
  },
  "hero.eyebrow": {
    "en": "One channel per project. Your choice of model.",
    "zh": "一群一项目，模型由你选择"
  },
  "hero.titleEn": {
    "en": "<span class=\"hero__lead\">Your</span><span class=\"hero__main\">agents<svg class=\"hero__spark\" aria-hidden=\"true\"><use href=\"#i-spark\"/></svg></span><span class=\"hero__tail\">in the group chat</span>",
    "zh": "<span class=\"zh-title-line hero__lead\">把你的</span><span class=\"zh-title-line hero__main\"><span class=\"zh-latin\">Agents</span><svg class=\"hero__spark\" aria-hidden=\"true\"><use href=\"#i-spark\"/></svg></span><span class=\"zh-title-line hero__tail\">接进项目群</span>"
  },
  "hero.lede": {
    "en": "A free, open-source personal AI agent on your own computer. Message it in Slack or Feishu and it puts Claude Code or Codex to work: your assistant when you are on your own, the team's teammate in a shared channel. Choose GPT, Claude, GLM, DeepSeek, MiniMax or Kimi. Your files and project memory stay on your machine.",
    "zh": "跑在你本地电脑上的免费开源 AI 助理。在飞书或 Slack 里交代一句，它就让 Claude Code 或 Codex 开工：一个人用是助理，进了项目群是团队的同事。GPT、Claude、GLM、DeepSeek、MiniMax、Kimi，按任务选择。项目文件与写下的记忆，留在自己的机器上。"
  },
  "hero.cta.primary": {
    "en": "See how it works",
    "zh": "看看它怎么工作"
  },
  "plat.trio": {
    "en": "Apple silicon & Intel · macOS 12+",
    "zh": "M 芯片与 Intel 芯片 · macOS 12 或更高版本"
  },
  "what.kicker": {
    "en": "FROM THE GROUP TO THE PROJECT",
    "zh": "从群聊到项目"
  },
  "what.h": {
    "en": "From group chat<br><em>to project work</em>",
    "zh": "<span class=\"zh-title-line\">群里一句话</span><span class=\"zh-title-line\"><em>项目往前走</em></span>"
  },
  "what.lede": {
    "en": "SintBot runs on your machine and joins the groups your team already uses. Each group is bound to one project: give it work, follow progress and review the result together.",
    "zh": "SintBot 跑在你自己的机器上，进的是团队本来就在用的群。一群绑定一个项目，在群里派活、看进度，一起评审结果。"
  },
  "plugin.kicker": {
    "en": "GET STARTED",
    "zh": "开始使用"
  },
  "desktop.download": {"en":"Download for Mac","zh":"下载 Mac 桌面版"},
  "desktop.download.win": {"en":"Download for Windows","zh":"下载 Windows 版"},
  "desktop.terminal.win": {"en":"Install from terminal","zh":"用终端安装"},
  "plugin.h": {
    "en": "Your next project<br><em>in the group chat</em>",
    "zh": "<span class=\"zh-title-line\">把下一个项目</span><span class=\"zh-title-line\"><em>接进群里</em></span>"
  },
  "plugin.lede": {"en": "Sign in to Claude Code or Codex on your computer, then open SintBot and choose a project folder. Send your first task locally or from Slack or Feishu.", "zh": "先在自己的电脑上登录 Claude Code 或 Codex，再打开 SintBot，选择项目文件夹。你可以在本机发出第一条任务，也可以接入飞书或 Slack。"},
  "plugin.meta.free": {
    "en": "Free & open source",
    "zh": "免费开源"
  },
  "plugin.meta.kind": {
    "en": "npm · sintbot v1.6.8",
    "zh": "npm · sintbot v1.6.8"
  },
  "plat.win": {
    "en": "Windows 10 & 11",
    "zh": "Windows 10 / 11"
  },
  "install.win": {
    "en": "On Windows, <a href=\"https://github.com/sintlab/sintbot/releases/download/setup-win-1/SintBot-Setup-x64.exe\">download the installer</a> and double-click it. It includes Node.js, runs SintBot in the background and opens setup in your browser. Or run this in PowerShell; it fetches Node.js itself when the PC has none. See <a class=\"install-guide\" href=\"/guide/install/#windows\">Install on Windows</a>.",
    "zh": "Windows 可以<a href=\"https://github.com/sintlab/sintbot/releases/download/setup-win-1/SintBot-Setup-x64.exe\">下载安装程序</a>，双击运行。它自带 Node.js，装好后在后台运行 SintBot，并在浏览器打开接入页。也可以在 PowerShell 里运行下面这条，电脑上没有 Node.js 时它会自己取一份。详见<a class=\"install-guide\" href=\"/zh/guide/install/#windows\">在 Windows 上安装</a>。"
  },
  "install.h": {
    "en": "Terminal installation (optional)",
    "zh": "终端安装（备选）"
  },
  "install.lede": {
    "en": "Use the <a class=\"install-guide\" href=\"/guide/install/\">1.6.8 installation guide</a> for the full configuration and exact startup commands.",
    "zh": "完整配置和准确的启动步骤见 <a class=\"install-guide\" href=\"/zh/guide/install/\">1.6.8 安装指南</a>。"
  },
  "install.quick": {
    "en": "Install with one command. The installer checks your environment, installs SintBot and verifies the result.",
    "zh": "复制一条命令即可安装。安装器自动检查环境、安装程序并验证结果。"
  },
  "install.1.title": {
    "en": "Prepare your computer",
    "zh": "准备运行环境"
  },
  "install.1.after": {
    "en": "On a Mac, confirm Node.js 22+; on Windows the installer brings its own. Claude Code and Codex need not be installed first: setup installs whichever is missing, and an existing sign-in is kept.",
    "zh": "Mac 上先确认 Node.js 22 及以上，Windows 上安装器自带。Claude Code、Codex 不用先装：接入页会装好缺的那个，已有的登录保留。"
  },
  "install.2.title": {
    "en": "Install SintBot",
    "zh": "独立安装"
  },
  "install.2.after": {
    "en": "Copy the command above and run it in Terminal. The installer verifies the package automatically.",
    "zh": "复制上方命令，在终端执行；安装器自动验证程序包。"
  },
  "install.3.title": {
    "en": "Scan to connect",
    "zh": "扫码接入飞书"
  },
  "install.3.after": {
    "en": "Open setup using the installation guide. Name the project and connect your chat; setup installs Claude Code or Codex in the background if either is missing. On Slack, create the app from a link that is already filled in, paste two tokens and send the bot one message. On Feishu, confirm the scan and SintBot creates the app and group. The executor’s live recommended model and thinking depth are saved for the new conversation.",
    "zh": "按安装指南打开本机接入页，填项目名，再用手机飞书扫码确认；缺的 Codex 或 Claude Code 会在后台装好。SintBot 自动建应用和群，并为新群保存执行器实时推荐的型号与思考深度。"
  },
  "install.4.title": {
    "en": "Start and verify",
    "zh": "启动并验证消息"
  },
  "install.4.after": {
    "en": "After setup completes, the console opens and SintBot keeps running in the background, also after you log in again. Check one read-only reply in the new conversation.",
    "zh": "接入完成后页面切到控制台，SintBot 在后台一直运行，以后登录也自动启动。在新群验证一条只读答复。"
  },
  "faq.kicker": {
    "en": "A FEW GOOD QUESTIONS",
    "zh": "你可能想知道"
  },
  "faq.h": {
    "en": "Before you <em>get started</em>",
    "zh": "<span class=\"zh-title-line\">开始之前</span><span class=\"zh-title-line\"><em>把这些说清楚</em></span>"
  },
  "faq.1.q": {
    "en": "What is SintBot?",
    "zh": "SintBot 是什么？"
  },
  "faq.1.a": {
    "en": "A coding assistant that connects a Slack channel or Feishu group to Claude Code or Codex on your own machine. Give it tasks there, choose the agent and model, and keep project files and saved notes together. How it differs from Claude Tag (which replaced Claude Code in Slack) and Codex Cloud: <a href=\"/guide/claude-code-codex-chat/\">the comparison</a>.",
    "zh": "把项目群连接到自己机器上的 Claude Code 或 Codex 的编码助手。在群里派活，按任务选择执行器与模型，让代码、素材和已保存的项目记忆留在同一个项目里。和官方的 Slack、云端方案有什么不同，见<a href=\"/zh/guide/claude-code-codex-chat/\">这篇对比</a>。"
  },
  "faq.9.q": {
    "en": "Is SintBot free?",
    "zh": "SintBot 收费吗？"
  },
  "faq.9.a": {
    "en": "Yes. SintBot is free and open source, with no paid tier and no SintBot account to create. It works through the Claude Code or Codex you already use, so the only costs are the model plans or API keys you choose. Projects, notes and settings stay as ordinary files on your computer, and updates install from the console.",
    "zh": "不收费。SintBot 免费开源，没有付费版，也不用注册 SintBot 账号。它通过你已经在用的 Claude Code 或 Codex 工作，费用只来自你自己选的模型套餐或 API Key。项目、笔记和设置都是你电脑上的普通文件，更新在控制台里完成。"
  },
  "faq.2.q": {
    "en": "Which chat platforms can I use?",
    "zh": "可以接入哪些聊天平台？"
  },
  "faq.2.a": {
    "en": "SintBot connects to Slack channels and direct messages, and Feishu groups. Each conversation binds to a project, with progress and results returned in the conversation.",
    "zh": "SintBot 可接入飞书群、Slack 的频道和私聊。每个群绑定自己的项目，任务进度和结果回到原来的对话里。"
  },
  "faq.3.q": {
    "en": "How do teams manage projects?",
    "zh": "多个项目如何管理？"
  },
  "faq.3.a": {
    "en": "Bind each group to its own project directory and configure its agent, model and permissions. Use the console to review group status, running tasks, queues and schedules.",
    "zh": "每个群绑定独立的项目目录，配置自己的执行器、模型和权限。在控制台查看各群状态、正在执行的任务、消息队列和定时安排。"
  },
  "faq.4.q": {
    "en": "Does everything work offline?",
    "zh": "全部处理都在离线环境完成吗？"
  },
  "faq.4.a": {
    "en": "No. SintBot and the project run on your machine, but the chat platform and configured model services require a network connection. Model requests follow the selected agent’s configuration and the service provider’s data policy.",
    "zh": "不是。SintBot 和项目在本机运行，聊天平台及配置的模型服务仍需联网。模型请求遵循所选执行器的配置及服务商的数据政策。"
  },
  "faq.5.q": {
    "en": "What do I need to install it?",
    "zh": "安装需要准备什么？"
  },
  "faq.5.a": {"en": "A Mac with Apple silicon or Intel running macOS 12 or later, and a Claude or ChatGPT account or a model API key. The desktop app includes Node.js, and setup installs Claude Code and Codex for you. Local conversations need no chat account. Slack needs a workspace where you can install an app (a free one works); connecting Feishu needs a China team identity and phone confirmation. Terminal installation on a Mac requires Node.js 22+. On Windows 10 (version 1809 or later) or Windows 11, x64: download the installer, or install from PowerShell with one command; neither needs Node.js installed first. The desktop app is macOS only.", "zh": "桌面版需要 macOS 12 及以上的 Mac（M 芯片或 Intel 芯片均可），以及一个 Claude 或 ChatGPT 账号，或一个模型 API Key。App 自带 Node.js，Claude Code 和 Codex 由接入页自动安装。本机对话无需飞书身份；连接飞书时才需要中国版的企业或团队身份和手机扫码确认。Mac 上用终端安装需要 Node.js 22 及以上。Windows 10（1809 及以上）和 Windows 11 的 x64 电脑也可以安装：下载安装程序，或在 PowerShell 里一行命令安装，都不用先装 Node.js。桌面 App 只有 macOS 版。"},
  "cta.h": {
    "en": "Bring your project<br><em>into the group chat</em>",
    "zh": "<span class=\"zh-title-line\">让项目回到</span><span class=\"zh-title-line\">团队的对话里</span>"
  },
  "cta.p": {
    "en": "Free and open source. Choose your coding agent and keep your project close.",
    "zh": "免费开源。选好编码助手，带着项目一起往前走。"
  },
  "foot.tag": {
    "en": "Project channels · Claude Code & Codex · Switchable models",
    "zh": "项目群驱动 · Claude Code 与 Codex · 模型可切换"
  },
  "foot.by": {
    "en": "SintLab",
    "zh": "SintLab"
  },
  "foot.privacy": {
    "en": "Privacy Policy",
    "zh": "隐私政策"
  },
  "foot.terms": {
    "en": "Terms of Service",
    "zh": "服务条款"
  },
  "foot.meta": {
    "en": "Not affiliated with Slack, Feishu, Anthropic, OpenAI or any other provider named here. Product names and logos belong to their respective owners.",
    "zh": "与 Slack、飞书、Anthropic、OpenAI 或其他提及的服务商无隶属关系，产品名称及标志归其各自所有者。"
  },
  "copy": {
    "en": "copy",
    "zh": "复制"
  },
  "foot.repo": {
    "en": "Repo",
    "zh": "GitHub 仓库"
  },
  "aria.mainNav": {"en": "Main navigation", "zh": "主导航"},
  "aria.workflow": {"en": "SintBot workflow", "zh": "SintBot 工作方式"},
  "aria.useCases": {"en": "Use cases", "zh": "常见用法"},
  "aria.copy": {"en": "Copy commands", "zh": "复制命令"},
  "aria.footer": {"en": "Footer", "zh": "页脚"},
  "aria.chooseLang": {"en": "Choose language", "zh": "选择语言"},
  "aria.language": {"en": "Language", "zh": "语言"},
  "totop.label": {
    "en": "Back to top",
    "zh": "返回顶部"
  },
  "skip": {
    "en": "Skip to content",
    "zh": "跳到正文"
  },
  "copy.ok": {
    "en": "copied",
    "zh": "已复制"
  },
  "copy.fail": {
    "en": "Select and copy manually",
    "zh": "请选中命令手动复制"
  },
  "models.kicker": {
    "en": "YOUR AGENTS. YOUR MODELS.",
    "zh": "执行器可选，模型也可选"
  },
  "models.h": {
    "en": "Choose the model<br><em>that fits the task</em>",
    "zh": "<span class=\"zh-title-line\">按你的工作方式</span><span class=\"zh-title-line\"><em>选择合适的模型</em></span>"
  },
  "models.lede": {
    "en": "Claude Code and Codex are the coding agents. GPT, Claude, GLM, DeepSeek, MiniMax and Kimi are the models behind them. Choose the combination that fits your project.",
    "zh": "Claude Code、Codex 是编码执行器；GPT、Claude、GLM、DeepSeek、MiniMax、Kimi 是背后的模型。为项目选择合适的组合。"
  },
  "models.p.claude": {
    "en": "through Claude Code",
    "zh": "通过 Claude Code"
  },
  "models.p.gpt": {
    "en": "through Codex",
    "zh": "通过 Codex"
  },
  "models.p.glm": {
    "en": "Claude Code · your API key",
    "zh": "Claude Code · 自备 API Key"
  },
  "models.p.deepseek": {
    "en": "Claude Code · your API key",
    "zh": "Claude Code · 自备 API Key"
  },
  "models.p.minimax": {
    "en": "Claude Code · your API key",
    "zh": "Claude Code · 自备 API Key"
  },
  "models.p.kimi": {
    "en": "Claude Code · your API key",
    "zh": "Claude Code · 自备 API Key"
  },
  "models.1.title": {
    "en": "Switch models in the group",
    "zh": "群里就能切"
  },
  "models.1.body": {
    "en": "Choose a configured model in the chat for the next task. Another model from the same provider keeps the conversation; another provider starts a fresh one. Project files and saved notes remain.",
    "zh": "在群里选择已配置的模型，下个任务起用它开工。同一家换型号接着当前对话，换到另一家会开启新对话，项目文件和已保存的记忆都保留。"
  },
  "models.2.title": {
    "en": "Choose a model for each project",
    "zh": "按项目配置，按任务选择"
  },
  "models.2.body": {
    "en": "Each group has its own coding agent and model. Claude Code connects to Claude or compatible services such as GLM, MiniMax and DeepSeek; Codex uses its own account and model configuration. <a href=\"/guide/claude-code-api-key/\">Set up a model API key</a>",
    "zh": "每个群有自己的执行器和模型。Claude Code 可连接 Claude、GLM、MiniMax、DeepSeek 等兼容服务；Codex 使用自己的账号和模型配置。<a href=\"/zh/guide/claude-code-api-key/\">国产模型 Key 怎么接</a>"
  },
  "models.3.title": {
    "en": "Keep shared project notes",
    "zh": "记忆比模型活得久"
  },
  "models.3.body": {
    "en": "Keep project conventions, decisions and unfinished work in local shared files such as <code>CLAUDE.md</code> and <code>AGENTS.md</code>. After you switch providers, the fresh conversation can read those notes and continue.",
    "zh": "把项目约定、决定和未完成事项写进 <code>CLAUDE.md</code>、<code>AGENTS.md</code> 等共享文件，留在本地。换模型后，新对话可以读取这些记录继续工作。"
  },
  "faq.7.q": {
    "en": "Which models can SintBot use?",
    "zh": "SintBot 可以使用哪些模型？"
  },
  "faq.7.a": {
    "en": "Use Claude through Claude Code, GPT through Codex, or add DeepSeek, GLM, Kimi or MiniMax to Claude Code with your own API key: pick the preset, paste the key, then choose the model for each group. Other compatible services can use custom endpoints. Step by step: <a href=\"/guide/claude-code-api-key/\">Claude Code with a DeepSeek, GLM, Kimi or MiniMax key</a>.",
    "zh": "通过 Claude Code 使用 Claude，通过 Codex 使用 GPT；也可在 Claude Code 中用自己的 API Key 接入 DeepSeek、GLM、Kimi、MiniMax：选好预设、填入 Key，再按群选型号。其他兼容服务可使用自定义端点。具体步骤见<a href=\"/zh/guide/claude-code-api-key/\">用国产模型 API Key 跑 Claude Code</a>。"
  },
  "faq.8.q": {
    "en": "What stays when I switch models?",
    "zh": "换模型之后，什么会保留？"
  },
  "faq.8.a": {
    "en": "Project files and saved shared notes always remain. Changing the model or thinking depth within one provider also keeps the conversation; moving to another provider, or between Claude Code and Codex, starts a fresh one. Before that, record decisions and unfinished work in the project so the next agent can read them and continue.",
    "zh": "项目文件和已保存的共享笔记都保留。同一家换型号、调思考深度，接着当前对话；换到另一家，或在 Claude Code 和 Codex 之间切换，会开启新对话。切换前把决定和待办写进项目，下一位助手即可读取记录，接着推进。"
  },
  "hero.cta.install": {
    "en": "Install SintBot",
    "zh": "安装 SintBot"
  },
  "demo.pause": {en: "Pause slideshow", zh: "暂停轮播"},
  "demo.play": {en: "Play slideshow", zh: "继续轮播"},
  "demo.tab.task": {
    "en": "Tasks",
    "zh": "群里派活"
  },
  "demo.tab.models": {
    "en": "Models",
    "zh": "切换模型"
  },
  "demo.tab.memory": {
    "en": "Memory",
    "zh": "项目记忆"
  },
  "demo.tab.local": {
    "en": "Local work",
    "zh": "本机执行"
  },
  "demo.task.running": {en: "Working in the website project", zh: "正在官网项目里处理"},
  "demo.task.done": {en: "Done in 2 min 40 s", zh: "已完成，用时 2 分 40 秒"},
  "demo.task.s1": {en: "Read the navigation markup and styles", zh: "读导航结构和样式"},
  "demo.task.s2": {en: "Rebuild the menu for small screens", zh: "重排小屏菜单"},
  "demo.task.s3.by": {en: "added by Leo", zh: "罗辑追加"},
  "demo.task.bot.time": {en: "10:02", zh: "10:03"},
  "demo.task.s3": {en: "Enlarge the menu button to 44 px", zh: "菜单按钮加大到 44px"},
  "demo.task.s4": {en: "Check at 390 and 768 px wide", zh: "检查 390 和 768 两种宽度"},
    "demo.task.sub1": {en: "Check 390 px", zh: "检查 390 宽度"},
    "demo.task.sub2": {en: "Check 768 px", zh: "检查 768 宽度"},
    "demo.task.sec": {en: " s", zh: " 秒"},
    "roles.bug.ask": {en: "<span class=\"gc-at\">@SintBot</span> The sign-in button does nothing in Safari. Can you look into it?", zh: "<span class=\"gc-at\">@SintBot</span> 登录页的按钮在 Safari 上点不了，查一下。"},
    "roles.bug.done": {en: "Done in 4 min 10 s", zh: "已完成，用时 4 分 10 秒"},
    "roles.bug.s1": {en: "Reproduce it in the sign-in page", zh: "在登录页复现问题"},
    "roles.bug.s2": {en: "Move the button above the overlay", zh: "把按钮移到遮罩层上面"},
    "roles.bug.s3": {en: "Run the sign-in tests", zh: "跑登录相关测试"},
    "roles.bug.reply": {en: "Fixed. An overlay was covering the button; one file changed and the tests pass.", zh: "修好了：按钮被遮罩层盖住。改动 1 个文件，测试通过。"},
    "roles.daily.tag": {en: "Scheduled task · every day 09:00", zh: "定时任务 · 每天 09:00"},
    "roles.daily.h": {en: "Yesterday at a glance", zh: "昨日数据"},
    "roles.daily.a": {en: "Visits", zh: "访问"},
    "roles.daily.b": {en: "Downloads", zh: "下载"},
    "roles.daily.c": {en: "New issues", zh: "新 issue"},
    "roles.daily.reply": {en: "Downloads are up 12% on the day before. Both new issues are about the install guide.", zh: "下载比前一天多 12%。两个新 issue 都和安装说明有关。"},
    "roles.ship.ask": {en: "<span class=\"gc-at\">@SintBot</span> Release 2.3.0 following the checklist.", zh: "<span class=\"gc-at\">@SintBot</span> 按清单发 2.3.0。"},
    "roles.ship.done": {en: "Done in 11 min 5 s", zh: "已完成，用时 11 分 5 秒"},
    "roles.ship.s1": {en: "Run the full test suite", zh: "跑全量测试"},
    "roles.ship.s2": {en: "Write the changelog entry", zh: "写更新记录"},
    "roles.ship.s3": {en: "Build, tag and push", zh: "打包、打标签、推送"},
    "roles.ship.reply": {en: "2.3.0 is out. All 312 tests pass and the notes are in the changelog.", zh: "2.3.0 已发布。312 项测试全部通过，说明写在更新记录里。"},
    "roles.research.ask": {en: "<span class=\"gc-at\">@SintBot</span> Compare the pricing pages of three similar products in a table.", zh: "<span class=\"gc-at\">@SintBot</span> 看看三家同类产品的定价页，整理成表。"},
    "roles.research.done": {en: "Done in 6 min 30 s", zh: "已完成，用时 6 分 30 秒"},
    "roles.research.s1": {en: "Read three pricing pages", zh: "读了 3 个定价页"},
    "roles.research.s2": {en: "Build the comparison table", zh: "整理对比表"},
    "roles.research.reply": {en: "The table is saved in the project, with the three takeaways at the top.", zh: "对比表已存进项目，开头三行是结论。"},
    "roles.page.ask": {en: "<span class=\"gc-at\">@SintBot</span> Change the homepage headline to the new one and send a screenshot.", zh: "<span class=\"gc-at\">@SintBot</span> 把首页标语换成新的，发张截图。"},
    "roles.page.done": {en: "Done in 1 min 50 s", zh: "已完成，用时 1 分 50 秒"},
    "roles.page.s1": {en: "Change the headline", zh: "换标语"},
    "roles.page.s2": {en: "Check the phone layout", zh: "检查手机布局"},
    "roles.page.reply": {en: "Updated. Here is how it looks on a phone.", zh: "已更新，手机上的效果如下。"},
    "roles.runs": {en: "Runs", zh: "何时跑"},
    "roles.uses": {en: "Uses", zh: "用到"},
    "roles.bug": {en: "Fix a bug", zh: "修 Bug"},
    "roles.bug.runs": {en: "When someone mentions it in the group", zh: "群里有人 @ 它的时候"},
    "roles.bug.uses": {en: "Project code, your test commands", zh: "项目代码、你的测试命令"},
    "roles.daily": {en: "Daily numbers", zh: "每日数据"},
    "roles.daily.runs": {en: "On a schedule, every day at 09:00", zh: "定时，每天 09:00"},
    "roles.daily.uses": {en: "Scheduled tasks, your own script", zh: "定时任务、你自己的脚本"},
    "roles.ship": {en: "Ship a release", zh: "发版"},
    "roles.ship.runs": {en: "When you say so", zh: "你说发版的时候"},
    "roles.ship.uses": {en: "Tests, your build scripts, the changelog", zh: "测试、打包脚本、更新记录"},
    "roles.research": {en: "Research", zh: "调研"},
    "roles.research.runs": {en: "Whenever you need it", zh: "需要的时候随时"},
    "roles.research.uses": {en: "Web pages, project notes", zh: "网页资料、项目笔记"},
    "roles.page": {en: "Update a page", zh: "改页面"},
    "roles.page.runs": {en: "When design or marketing asks", zh: "设计或运营 @ 它的时候"},
    "roles.page.uses": {en: "Project code, screenshots", zh: "项目代码、截图"},
    "roles.h": {en: "Hand it the jobs<br><em>that keep coming back</em>", zh: "<span class=\"zh-title-line\">这些反复出现的活</span><span class=\"zh-title-line\"><em>都可以交给它</em></span>"},
    "roles.kicker": {en: "What teams hand over", zh: "常见用法"},
    "roles.lede": {en: "Pick a job to see how the conversation goes: when it runs, what it uses, and what comes back to the group.", zh: "选一种活，看看对话怎么进行：什么时候跑、用到什么、最后把什么交回群里。"},
    "roles.note": {en: "Illustrated example · fictional data", zh: "示例对话 · 数据为虚构"},
    "fx.img.ask": {en: "A launch banner in the site's style", zh: "按官网风格做一张活动头图"},
    "fx.img.cap": {en: "Project colours", zh: "沿用项目配色"},
    "fx.con.run": {en: "Running", zh: "运行中"},
    "fx.con.queue": {en: "1 queued", zh: "排队 1"},
    "fx.con.idle": {en: "Idle", zh: "空闲"},
    "fx.cron.when": {en: "Daily 09:00", zh: "每天 09:00"},
    "fx.cron.task": {en: "Data summary", zh: "数据汇总"},
    "fx.cron.sent": {en: "Posted to the group", zh: "已发到群里"},
    "fx.perm.read": {en: "Read-only", zh: "只读"},
    "fx.perm.dev": {en: "Developer", zh: "开发"},
    "fx.perm.full": {en: "Full trust", zh: "全信任"},
    "fx.perm.mask": {en: "Keys are masked before sending", zh: "密钥发出前先遮盖"},
    "fx.take.1": {en: "A screenshot arrives in the chat", zh: "页面截图发到群里"},
    "fx.take.2": {en: "You sign in yourself", zh: "你用手机或电脑完成登录"},
    "fx.take.3": {en: "The agent carries on, signed in", zh: "助手沿用登录状态接着做"},
  "demo.task.reply": {en: "The mobile navigation now fits small screens and the menu button is easier to tap. Typography is unchanged.", zh: "手机导航已适配小屏，菜单按钮更好点了，字体和排版保持原样。"},
  "demo.task.files": {en: "3 files changed", zh: "改动 3 个文件"},
  "demo.p1.mark": {en: "M", zh: "程"},
  "demo.p1": {en: "Maya", zh: "程心"},
  "demo.task.ask": {en: "<span class=\"gc-at\">@SintBot</span> Keep the typography as it is and make the mobile navigation work better. Show me when it is done.", zh: "<span class=\"gc-at\">@SintBot</span> 沿用原来的字体排版，把手机导航优化一下，做好给我看。"},
  "demo.bot.tag": {en: "APP", zh: "机器人"},
  "demo.p2.mark": {en: "L", zh: "罗"},
  "demo.p2": {en: "Leo", zh: "罗辑"},
  "demo.task.more": {en: "<span class=\"gc-at\">@SintBot</span> Make the menu button easier to tap as well.", zh: "菜单按钮的点击区域也加大一点。"},
  "demo.models.h": {en: "Model for this conversation", zh: "为这个群选模型"},
  "demo.models.route": {en: "via Claude Code", zh: "通过 Claude Code"},
  "demo.models.codex": {en: "via Codex", zh: "通过 Codex"},
  "demo.models.note": {en: "Switched to GLM. A new conversation starts here, and saved project notes carry over.", zh: "已切到 GLM，从这里开始新对话，已保存的项目笔记继续保留。"},
  "demo.models.ask": {en: "<span class=\"gc-at\">@SintBot</span> !model", zh: "/model"},
  "demo.memory.tab": {en: "project notes", zh: "项目笔记"},
  "demo.memory.line2": {en: "Keep the existing type and spacing.", zh: "沿用现有字体与间距。"},
  "demo.memory.line3": {en: "Mobile navigation: updated and reviewed.", zh: "手机导航：已更新并检查。"},
  "demo.memory.line4": {en: "Next: review the installation section.", zh: "下一步：检查安装说明。"},
  "demo.memory.reply": {en: "Picking up from the project notes: I am reviewing the installation section now. Chat details that were not saved to the notes did not carry over.", zh: "按项目笔记接着做：现在检查安装说明。没写进笔记的聊天细节，我这边看不到。"},
  "demo.memory.day": {en: "The next day", zh: "第二天"},
  "demo.memory.ask": {en: "<span class=\"gc-at\">@SintBot</span> Pick up where we left off. What is next?", zh: "<span class=\"gc-at\">@SintBot</span> 接着昨天的做，下一步是什么？"},
  "demo.local.host": {en: "Maya’s Mac mini", zh: "程心的 Mac mini"},
  "demo.local.reply": {en: "All of it is in the project folder on this Mac. Code, assets and saved notes stay here, and the selected model service handles model requests.", zh: "改动都在这台 Mac 的项目目录里。代码、素材和已保存的笔记留在本机，模型请求由所选模型服务处理。"},
  "demo.local.ask": {en: "<span class=\"gc-at\">@SintBot</span> Which files did you change?", zh: "<span class=\"gc-at\">@SintBot</span> 改了哪些文件？"},
  "demo.side.title": {en: "Northwind Studio", zh: "消息"},
  "demo.g1.mark": {en: "W", zh: "官"},
  "demo.g1": {en: "website", zh: "官网项目"},
  "demo.g1.sub": {en: "SintBot: 3 files changed", zh: "SintBot：改动 3 个文件"},
  "demo.g2.mark": {en: "A", zh: "A"},
  "demo.g2": {en: "ios-app", zh: "App 项目"},
  "demo.g2.sub": {en: "Build 214 is on TestFlight", zh: "214 版已上 TestFlight"},
  "demo.g3.mark": {en: "D", zh: "数"},
  "demo.g3": {en: "data-dashboard", zh: "数据看板"},
  "demo.g3.sub": {en: "Weekly numbers are ready", zh: "周报数据已生成"},
  "demo.g4.mark": {en: "D", zh: "文"},
  "demo.g4": {en: "docs", zh: "文档站"},
  "demo.g4.sub": {en: "Install guide reviewed", zh: "安装说明已检查"},
  "demo.side.host": {en: "Running on Maya’s Mac mini", zh: "运行在程心的 Mac mini 上"},
  "demo.app": {en: "Slack", zh: "飞书"},
  "demo.example": {en: "Example conversation", zh: "示例对话"},
  "demo.group.meta": {en: "Thread", zh: "3 人"},
  "demo.composer": {en: "Message #website", zh: "发送给 官网项目"},
  "flow.1.h": {
    "en": "One group, one project",
    "zh": "一群一项目，直接派活"
  },
  "flow.1.p": {
    "en": "Bind a chat group to a project. Anyone on the team can describe a task, add context and ask the agent to read or change code, work on design or prepare a report.",
    "zh": "一个聊天群绑定一个项目，团队成员在群里说需求、补充上下文，让助手读代码、改代码、做设计、出报告。"
  },
  "flow.2.h": {
    "en": "Work on your own machine",
    "zh": "在自己的机器上执行"
  },
  "flow.2.p": {
    "en": "Each turn goes to Claude Code or Codex, working in the bound project directory with the model, tools and permissions you configure.",
    "zh": "每一轮交给 Claude Code 或 Codex，在绑定的项目目录里工作，使用你配置的模型、工具与权限。"
  },
  "flow.3.h": {
    "en": "Get progress and results in the group",
    "zh": "进度与结果回到群里"
  },
  "flow.3.p": {
    "en": "Follow progress in the group, then review the reply, images or files together. Continue the discussion and ask for changes where the work began.",
    "zh": "执行时在群里更新进度，完成后交付回复、图片或文件；团队围绕结果继续讨论和修改。"
  }
  };

  // 只存访客亲手点过的语言。没点过时英文页顶部的 lang.js 按系统首选语言把中文系统送到 /zh/,其他语言留英文(2026-11-21 用户定)。旧键 cc_bot_site_lang 作废
  const STORAGE_KEY = "sintbot_site_lang";

  // Each language has its own URL: / (en) and /zh/ (zh, generated by scripts/build-zh.mjs),
  // so a copied link carries its language and share cards come out in that language.
  const onZhPath = /^\/zh(\/|$)/.test(window.location.pathname);
  let forcedByQuery = false;

  function pickInitialLang() {
    // ?lang=en|zh wins (used for previews / screenshots) and leaves the URL alone.
    try {
      const q = new URLSearchParams(window.location.search).get("lang");
      if (q === "en" || q === "zh") { forcedByQuery = true; return q; }
    } catch (_) { /* ignore */ }
    // An explicit /zh/ link means Chinese, whatever was chosen before.
    if (onZhPath) return "zh";
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "en" || saved === "zh") return saved;
    } catch (_) { /* ignore */ }
    // Not chosen yet: lang.js has already sent a Chinese system to /zh/, so this page is English.
    return "en";
  }

  // Keep the address bar on the language's own path without reloading.
  // Assets and page links are root-absolute, so the document works under either path.
  function syncPath(lang) {
    if (forcedByQuery || !window.history || !history.replaceState) return;
    const want = lang === "zh" ? "/zh/" : "/";
    const path = window.location.pathname;
    const isHome = path === "/" || path === "/index.html" || /^\/zh(\/|\/index\.html)?$/.test(path);
    if (!isHome || path === want) return;
    const search = window.location.search.replace(/([?&])lang=(en|zh)(&|$)/, "$1").replace(/[?&]$/, "");
    try { history.replaceState(history.state, "", want + search + window.location.hash); } catch (_) { /* ignore */ }
  }

  function applyLang(lang, persist) {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    if (translations["meta.title"]) document.title = translations["meta.title"][lang === "zh" ? "zh" : "en"];
    syncPath(lang);
    const description = translations["meta.description"][lang];
    document.querySelectorAll('meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]').forEach((meta) => meta.content = description);
    document.querySelectorAll('meta[property="og:title"], meta[name="twitter:title"]').forEach((meta) => meta.content = translations["meta.title"][lang]);
    document.querySelectorAll("[data-guide]").forEach(link => {link.href = `${lang === "zh" ? "/zh" : ""}/guide/${link.dataset.guide}/`;});
    document.querySelectorAll("[data-local-page]").forEach(link => {link.href = `${lang === "zh" ? "/zh" : ""}/${link.dataset.localPage}/`;});
    document.querySelectorAll(".install-guide").forEach((link) => { link.href = `${lang === "zh" ? "/zh" : ""}/guide/install/`; });

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      const entry = translations[key];
      if (!entry) return;
      const value = entry[lang] != null ? entry[lang] : entry.en;
      el.textContent = value;
    });

    document.querySelectorAll("[data-i18n-html]").forEach((el) => {
      const key = el.getAttribute("data-i18n-html");
      const entry = translations[key];
      if (!entry) return;
      const value = entry[lang] != null ? entry[lang] : entry.en;
      el.innerHTML = value;
    });

    document.querySelectorAll("[data-i18n-svg]").forEach((el) => {
      const key = el.getAttribute("data-i18n-svg");
      const entry = translations[key];
      if (!entry) return;
      const value = entry[lang] != null ? entry[lang] : entry.en;
      el.textContent = value;
    });

    // <img alt> — attribute, not text content
    document.querySelectorAll("[data-i18n-alt]").forEach((el) => {
      const key = el.getAttribute("data-i18n-alt");
      const entry = translations[key];
      if (!entry) return;
      const value = entry[lang] != null ? entry[lang] : entry.en;
      el.setAttribute("alt", value);
    });

    // aria-label — attribute, read by screen readers only
    document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
      const entry = translations[el.getAttribute("data-i18n-aria")];
      if (!entry) return;
      el.setAttribute("aria-label", entry[lang] != null ? entry[lang] : entry.en);
    });

    document.querySelectorAll(".lang-toggle__btn").forEach((b) => {
      const target = b.getAttribute("data-lang");
      if (target === lang) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
      b.href = (target === "zh" ? "/zh/" : "/") + window.location.hash;
    });
    const currentLanguage = document.querySelector("[data-language-current]");
    if (currentLanguage) currentLanguage.textContent = lang === "zh" ? "简体中文" : "English";

    if (persist) { try { localStorage.setItem(STORAGE_KEY, lang); } catch (_) { /* ignore */ } }
    document.dispatchEvent(new CustomEvent("sintbot:languagechange", { detail: { lang } }));
  }

  const initialLang = pickInitialLang();
  applyLang(initialLang, false); // only an explicit toggle click is remembered

  document.querySelectorAll(".lang-toggle__btn").forEach((btn) => {
    btn.addEventListener("click", (event) => {
      event.preventDefault();
      const target = btn.getAttribute("data-lang");
      if (target !== "en" && target !== "zh") return;
      forcedByQuery = false; // an explicit click is a real choice: persist it and move the URL
      applyLang(target, true);
      const picker = btn.closest("details");
      if (picker) { picker.open = false; picker.querySelector("summary").focus(); }
    });
  });

  document.querySelectorAll(".lang-toggle__btn").forEach((button) => {
    button.addEventListener("keydown", (event) => {
      if (event.key === " ") { event.preventDefault(); button.click(); }
    });
  });

  document.addEventListener("click", (event) => {
    document.querySelectorAll(".language-picker[open]").forEach((picker) => {
      if (!picker.contains(event.target)) picker.open = false;
    });
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    document.querySelectorAll(".language-picker[open]").forEach((picker) => {
      picker.open = false; picker.querySelector("summary").focus();
    });
  });

  // Entrance animation is owned by motion.js; content is visible without it.

  // 3) Copy buttons -------------------------------------------------------
  document.querySelectorAll(".copy[data-copy]").forEach((btn) => {
    btn.title = btn.textContent.trim();
    btn.addEventListener("click", async () => {
      const text = btn.getAttribute("data-copy") || "";
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
        } else {
          const ta = document.createElement("textarea");
          ta.value = text;
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          let copied = false;
          try { copied = document.execCommand("copy"); } finally { document.body.removeChild(ta); }
          if (!copied) throw new Error("Copy was not accepted");
        }
        const original = btn.textContent;
        const lang = document.documentElement.lang.indexOf("zh") === 0 ? "zh" : "en";
        btn.textContent = lang === "zh" ? "已复制" : "copied";
        btn.classList.add("is-ok");
        const status = document.querySelector(".copy-status");
        if (status) status.textContent = translations["copy.ok"][lang];
        setTimeout(() => {
          btn.textContent = original;
          btn.classList.remove("is-ok");
        }, 1400);
      } catch (err) {
        const lang = document.documentElement.lang.indexOf("zh") === 0 ? "zh" : "en";
        const status = document.querySelector(".copy-status");
        if (status) status.textContent = translations["copy.fail"][lang];
        btn.textContent = lang === "zh" ? "复制失败" : "Copy failed";
        setTimeout(() => {
          const lang = document.documentElement.lang.indexOf("zh") === 0 ? "zh" : "en";
          btn.textContent = lang === "zh" ? "复制" : "copy";
        }, 1600);
      }
    });
  });

  // 4) Back-to-top button — show after roughly one viewport of scroll ---
  const toTop = document.querySelector(".to-top");
  if (toTop) {
    let rafTop = 0;
    const updateToTop = () => {
      toTop.classList.toggle("is-visible", window.scrollY > window.innerHeight);
      rafTop = 0;
    };
    window.addEventListener(
      "scroll",
      () => {
        if (!rafTop) rafTop = requestAnimationFrame(updateToTop);
      },
      { passive: true }
    );
    updateToTop();
  }

  // 5) Smooth-scroll anchors with offset for sticky nav ------------------
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      if (!id || id === "#") return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      if (a.classList.contains("skip-link")) target.focus({ preventScroll: true });
      const navH = document.querySelector(".nav")?.offsetHeight || 0;
      // The top anchor is the nav itself, which is fixed: measuring it gives the current position, so go to 0.
      const top = id === "#top" ? 0 : target.getBoundingClientRect().top + window.scrollY - navH - 8;
      window.scrollTo({
        top,
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    });
  });

  // 6) Analytics live in /track.js, shared by every page of the site.

})();
