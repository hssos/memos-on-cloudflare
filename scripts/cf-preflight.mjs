#!/usr/bin/env node
/**
 * Cloudflare 资源体检 / wrangler.toml 校准
 *
 * 上游 wrangler.toml 里的 database_id、bucket_name、KV id 都是作者自己的。
 * 直接 `npm run deploy` 会把 Worker 绑到别人的资源（或直接报错）。
 *
 * 这个脚本不看名字猜，而是直接读线上 Worker 的真实绑定（/settings），
 * 用它回写 wrangler.toml —— 保证"部署前后绑的是同一个数据库"。
 *
 * 用法:
 *   node scripts/cf-preflight.mjs             # 只体检
 *   node scripts/cf-preflight.mjs --write      # 体检通过后回写 wrangler.toml
 *
 * 凭据: CLOUDFLARE_API_TOKEN 环境变量，或先执行 npx wrangler login
 */
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const DOMAIN = process.env.CF_MEMOS_DOMAIN || "me.704878.xyz";
const WRITE = process.argv.includes("--write");
const API = "https://api.cloudflare.com/client/v4";
const CONFIG = "wrangler.toml";

function readWranglerOAuth() {
  const candidates = [
    join(process.env.APPDATA || "", "xdg.config", ".wrangler", "config", "default.toml"),
    join(homedir(), ".wrangler", "config", "default.toml"),
    join(homedir(), ".config", ".wrangler", "config", "default.toml"),
  ];
  for (const p of candidates) {
    if (!p || !existsSync(p)) continue;
    const raw = readFileSync(p, "utf8");
    const token = raw.match(/oauth_token\s*=\s*"([^"]+)"/)?.[1];
    const exp = raw.match(/expiration_time\s*=\s*"([^"]+)"/)?.[1];
    if (token) return { token, exp, from: p };
  }
  return null;
}

const cred = process.env.CLOUDFLARE_API_TOKEN
  ? { token: process.env.CLOUDFLARE_API_TOKEN, from: "CLOUDFLARE_API_TOKEN" }
  : readWranglerOAuth();

if (!cred) {
  console.error("找不到 Cloudflare 凭据。先执行: npx wrangler login");
  process.exit(2);
}

async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${cred.token}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    const msg = json?.errors?.map((e) => `${e.code} ${e.message}`).join("; ") || res.statusText;
    throw new Error(`${method} ${path} -> ${res.status}: ${msg}`);
  }
  return json.result;
}

const line = (k, v) => console.log(`  ${String(k).padEnd(20)} ${v}`);

(async () => {
  console.log(`凭据: ${cred.from}${cred.exp ? `（OAuth 到期 ${cred.exp}）` : ""}`);

  console.log("\n[1] 账号");
  const accounts = await api("/accounts?per_page=50");
  let accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  if (!accountId) {
    if (accounts.length === 1) accountId = accounts[0].id;
    else {
      accounts.forEach((a) => line(a.name, a.id));
      console.error("  账号不止一个，请设置 CLOUDFLARE_ACCOUNT_ID");
      process.exit(2);
    }
  }
  line("account", `${accounts.find((a) => a.id === accountId)?.name || "?"} / ${accountId}`);

  console.log(`\n[2] 哪个 Worker 在服务 ${DOMAIN}`);
  let workerName = null;
  try {
    const domains = await api(`/accounts/${accountId}/workers/domains`);
    const hit = domains.find((d) => d.hostname === DOMAIN);
    if (hit) {
      workerName = hit.service;
      line("域名归属", `${hit.hostname} -> ${hit.service}`);
    } else {
      line("域名归属", "未找到，现有域名：");
      domains.slice(0, 15).forEach((d) => line("", `${d.hostname} -> ${d.service}`));
    }
  } catch (e) {
    console.log(`  查询失败: ${e.message}`);
  }

  if (!workerName) {
    console.error("\n无法确定 Worker 名字。部署到错名字 = 新开一个 Worker，线上毫无变化。");
    try {
      const scripts = await api(`/accounts/${accountId}/workers/scripts`);
      console.log("  账号内现有 Worker：");
      scripts.slice(0, 20).forEach((s) => line(s.id, ""));
    } catch {}
    process.exit(1);
  }

  console.log("\n[3] 线上 Worker 的真实绑定（关键）");
  let bindings = [];
  try {
    const settings = await api(`/accounts/${accountId}/workers/scripts/${workerName}/settings`);
    bindings = settings.bindings || [];
    bindings.forEach((b) => {
      const val =
        b.type === "d1" ? b.id :
        b.type === "r2_bucket" ? b.bucket_name :
        b.type === "kv_namespace" ? b.namespace_id :
        b.type === "plain_text" ? b.text : b.type;
      line(`${b.type}:${b.name}`, val);
    });
  } catch (e) {
    console.log(`  读取绑定失败: ${e.message}`);
  }

  const d1 = bindings.find((b) => b.type === "d1" && b.name === "DB");
  const r2 = bindings.find((b) => b.type === "r2_bucket" && b.name === "BUCKET");
  // 老版本把 KV 绑定叫 cfmemos-kv，新版代码读的是 env.CACHE。
  // 同一个命名空间换个绑定名即可，不能因为名字不叫 CACHE 就当没有。
  const kv = bindings.find((b) => b.type === "kv_namespace" && b.name === "CACHE")
    || bindings.find((b) => b.type === "kv_namespace");
  const ai = bindings.find((b) => b.type === "ai");

  console.log("\n[4] 数据库迁移是否已应用");
  if (d1?.id) {
    try {
      const rows = await api(`/accounts/${accountId}/d1/database/${d1.id}/query`, {
        method: "POST",
        body: { sql: "SELECT name FROM d1_migrations ORDER BY id" },
      });
      const applied = (rows?.[0]?.results || []).map((r) => r.name);
      applied.forEach((n) => line("applied", n));
      const files = readdirSync("migrations").filter((f) => f.endsWith(".sql")).sort();
      const missing = files.filter((f) => !applied.some((a) => a.startsWith(f.slice(0, 4))));
      if (missing.length) console.log(`  ! 未应用: ${missing.join(", ")} —— 部署后需执行 npm run db:migrate:remote`);
      else console.log("  迁移齐全，不需要额外跑迁移");
    } catch (e) {
      console.log(`  查询失败: ${e.message}`);
    }
  } else {
    console.log("  没读到 D1 绑定，跳过");
  }

  console.log("\n=== 结论 ===");
  const problems = [];
  if (!d1?.id) problems.push("线上 Worker 没有 D1 绑定（不可能是这个项目，或权限不足）");
  if (!r2) problems.push("线上 Worker 没有 R2 绑定 —— 附件会失败");
  if (!ai) problems.push("线上 Worker 没有 AI 绑定 —— 语音转写会失败");

  if (problems.length) {
    problems.forEach((p) => console.log("  ! " + p));
    console.log("\n先别部署，把上面的绑定列表发我。");
    process.exit(1);
  }

  console.log(`  Worker : ${workerName}`);
  console.log(`  D1     : ${d1.id}`);
  console.log(`  R2     : ${r2.bucket_name}`);
  console.log(`  KV     : ${kv ? kv.namespace_id : "(无 CACHE 绑定，将移除配置)"}`);
  console.log(`  AI     : 已绑定`);

  if (!WRITE) {
    console.log("\n仅体检。确认无误后加 --write 回写 wrangler.toml。");
    return;
  }

  let toml = readFileSync(CONFIG, "utf8");
  toml = toml.replace(/^name\s*=\s*".*"$/m, `name = "${workerName}"`);
  toml = toml.replace(/^database_id\s*=\s*".*"$/m, `database_id = "${d1.id}"`);
  toml = toml.replace(/^bucket_name\s*=\s*".*"$/m, `bucket_name = "${r2.bucket_name}"`);
  if (kv) toml = toml.replace(/^id\s*=\s*"[0-9a-f]{32}"$/m, `id = "${kv.namespace_id}"`);
  else toml = toml.replace(/\[\[kv_namespaces\]\][\s\S]*?^id\s*=\s*"[^"]*"\s*$/m, "");
  writeFileSync(CONFIG, toml, "utf8");
  console.log(`\n已回写 ${CONFIG}`);
})().catch((e) => {
  console.error("\n失败: " + e.message);
  process.exit(1);
});
