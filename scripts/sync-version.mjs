// 官网写的版本号(app.js 的 VERSION:插件卡片 + JSON-LD softwareVersion)跟 npm 上 sintbot 的最新版走。
//   node scripts/sync-version.mjs                  只核对:不一致退出 1
//   node scripts/sync-version.mjs --write          不一致就改:VERSION → 公开仓该版标签的 install.sh
//                                                  → 用该版标签的 CHANGELOG*.json 重新生成 /changelog/ 两页(scripts/changelog.mjs)
//                                                  → build-zh → 文字变了的页面 sitemap lastmod 改成当天(北京)
//   node scripts/sync-version.mjs --write --target 1.2.3   不查 npm,按给定版本改写(本地验改写结果用,别推)
//   加 --guides-reviewed                           指南已按新版核对过:把指南里 <span data-current-version> 的版本号一起改
//                                                  (没有这个参数时,指南还写着旧版就不推进;「服务 1.2.3 起」这类说法不在标记里,不会被改)
// 每小时由 .github/workflows/version-sync.yml 跑 --write;有改动它负责提交、请求 Pages 构建、等线上生效。
// 在 GitHub Actions 里会把 changed=0|1、version=V 写进 $GITHUB_OUTPUT。
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { visible } from './visible.mjs'
import { get, loadChangelogs, changelogPages } from './changelog.mjs'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const SITE = 'https://sintbot.com'
const args = process.argv.slice(2)
const write = args.includes('--write')
const guidesReviewed = args.includes('--guides-reviewed')
const target = args.includes('--target') ? args[args.indexOf('--target') + 1] : null
if (args.includes('--target') && !/^\d+\.\d+\.\d+$/.test(target || '')) throw new Error('--target 要跟一个版本号,如 1.2.3')

const file = (f) => path.join(ROOT, f)
const read = (f) => readFileSync(file(f), 'utf8')
const output = (k, v) => { if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`) }

const appJs = read('app.js')
const site = (appJs.match(/const VERSION = "([^"]+)";/) || [])[1]
if (!site) throw new Error('app.js 里找不到 const VERSION')

let latest = target
if (!latest) {
  const res = get('https://registry.npmjs.org/sintbot/latest')
  if (res.status !== 200) throw new Error(`npm registry HTTP ${res.status}`)
  latest = JSON.parse(res.text).version
}

if (!write) {
  if (site !== latest) {
    console.error(`官网写的是 v${site},npm 最新是 v${latest}:跑 node scripts/sync-version.mjs --write(或等每小时的自动同步)`)
    process.exit(1)
  }
  console.log(`sync-version: v${site},与 npm 一致`)
  process.exit(0)
}

// Same-version runs must preserve reviewed installer fixes made after a tag.
// Fetch the tagged installer only when advancing the site's version.
if (site === latest) {
  console.log(`sync-version: v${site},与 npm 一致,保留当前 install.sh,不用改`)
  output('changed', 0); output('version', latest)
  process.exit(0)
}

// sitemap 里的页面 → 改之前的可见文字,build-zh 之后比对
const sitemapXml = read('sitemap.xml')
const pages = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => {
  let f = m[1].replace(SITE, '').replace(/^\//, '')
  if (f === '' || f.endsWith('/')) f += 'index.html'
  return { loc: m[1], f }
})
const before = new Map(pages.map((p) => [p.f, visible(read(p.f))]))
const changed = []
const oldVersion = new RegExp(site.replaceAll('.', '\\.') + '(?![0-9])', 'g')
// Release-specific instructions need a human review. The guides mark where they
// state the current version; "from service 1.2.3" statements are outside the
// marks and stay. An unattended run never relabels a guide as verified for a new
// package; a release passes --guides-reviewed once the guides have been read.
const GUIDES = ['guide/install/index.html', 'zh/guide/install/index.html', 'guide/usage/index.html', 'zh/guide/usage/index.html']
const MARKED = /(<span data-current-version>)(\d+\.\d+\.\d+)(<\/span>)/g
const guideEdits = []
for (const guide of GUIDES.filter((g) => existsSync(file(g)))) {
  const text = read(guide)
  const stated = [...text.matchAll(MARKED)].map((m) => m[2])
  if (!stated.length) throw new Error(`${guide} no longer marks the version it documents`)
  if (stated.every((v) => v === latest)) continue
  if (!guidesReviewed) throw new Error(`Review ${guide} for v${latest} before advancing the site; it still documents v${stated[0]}`)
  guideEdits.push([guide, text.replace(MARKED, (_, open, __, close) => open + latest + close)])
}

// 一键安装脚本是公开仓根目录 install.sh 的副本,跟该版标签对齐
const raw = get(`https://raw.githubusercontent.com/sintlab/sintbot/v${latest}/install.sh`)
let installer = null
if (raw.status === 200) {
  installer = raw.text
} else if (target) {
  console.log(`(标签 v${latest} 取不到 install.sh:HTTP ${raw.status},--target 下跳过)`)
} else {
  throw new Error(`取 v${latest} 标签的 install.sh 失败:HTTP ${raw.status}`)
}
// Windows 的一键安装脚本 install.ps1 同样跟标签对齐；早于它的标签没有这个文件，取不到就保留现有的
const rawPs = get(`https://raw.githubusercontent.com/sintlab/sintbot/v${latest}/install.ps1`)
const winInstaller = rawPs.status === 200 ? rawPs.text : null
// 更新记录两页按同一标签的 CHANGELOG.en.json / CHANGELOG.json 生成;取不到或缺这一版的条目就不推进版本
let notes = null
try {
  notes = changelogPages(latest, loadChangelogs(latest))
} catch (e) {
  if (!(target && e.status)) throw e
  console.log(`(${e.message},--target 下跳过更新记录)`)
}

// Fetch everything first, then write: a failed fetch leaves every file as it was.
if (installer !== null && installer !== read('install.sh')) { writeFileSync(file('install.sh'), installer); changed.push(`install.sh 换成 v${latest} 标签的版本`) }
if (winInstaller !== null && (!existsSync(file('install.ps1')) || winInstaller !== read('install.ps1'))) { writeFileSync(file('install.ps1'), winInstaller); changed.push(`install.ps1 换成 v${latest} 标签的版本`) }
for (const [f, html] of notes || []) {
  if (existsSync(file(f)) && read(f) === html) continue
  mkdirSync(path.dirname(file(f)), { recursive: true })
  writeFileSync(file(f), html)
  changed.push(`${f} 按 v${latest} 标签的更新记录重新生成`)
}

for (const [guide, text] of guideEdits) {
  writeFileSync(file(guide), text)
  changed.push(`${guide} 的版本号改成 v${latest}`)
}

// Do not advance VERSION before the required fetches succeed: otherwise
// the next same-version run would skip the interrupted upgrade permanently.
writeFileSync(file('app.js'), appJs.replace(oldVersion, latest))
changed.push(`VERSION ${site} → ${latest}`)

if (!changed.length) {
  console.log(`sync-version: v${site},与 npm 一致,install.sh 也一致,不用改`)
  output('changed', 0); output('version', latest)
  process.exit(0)
}

execFileSync('node', [file('scripts/build-zh.mjs')], { stdio: 'inherit' })

const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' })
let sitemapOut = sitemapXml
for (const p of pages) {
  if (visible(read(p.f)) === before.get(p.f)) continue
  const re = new RegExp(`(<loc>${p.loc.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}</loc>\\s*<lastmod>)[^<]+`)
  sitemapOut = sitemapOut.replace(re, `$1${today}`)
  changed.push(`${p.f} 文字有变,lastmod → ${today}`)
}
if (sitemapOut !== sitemapXml) writeFileSync(file('sitemap.xml'), sitemapOut)

console.log(`sync-version:\n  ${changed.join('\n  ')}`)
output('changed', 1); output('version', latest)
