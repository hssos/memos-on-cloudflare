import { Hono } from "hono";
import { cors } from "hono/cors";
import type { Env } from "./types";
import { authRequired } from "./middleware/auth";
import { authRoutes } from "./routes/auth";
import { memoRoutes } from "./routes/memos";
import { userRoutes } from "./routes/users";
import { attachmentRoutes } from "./routes/attachments";
import { fileRoutes } from "./routes/files";
import { instanceRoutes } from "./routes/instance";
import { healthRoutes } from "./routes/health";
import { shortcutRoutes } from "./routes/shortcuts";
import { idpRoutes } from "./routes/idp";
import { aiRoutes } from "./routes/ai";
import { sseRoutes } from "./routes/sse";
import { exploreRssRoutes, rssRoutes } from "./routes/rss";
import { findUserById } from "./db/user";
import { formatUser } from "./routes/users";

const app = new Hono<{ Bindings: Env }>();

/** 旧域名 → 主域名，页面级 301 合并重复内容；/api 与 /file 原样透传 */
const LEGACY_HOSTS: Record<string, string> = {
  "me.704878.xyz": "me.hssos.com",
};

app.use("*", async (c, next) => {
  const target = LEGACY_HOSTS[new URL(c.req.url).hostname];
  const method = c.req.method;
  if (target && (method === "GET" || method === "HEAD")) {
    const url = new URL(c.req.url);
    if (!url.pathname.startsWith("/api/") && !url.pathname.startsWith("/file/")) {
      url.hostname = target;
      return c.redirect(url.toString(), 301);
    }
  }
  return next();
});

app.use("/api/*", cors());

app.route("/api/v1/auth", authRoutes);
app.get("/api/v1/user/me", authRequired, async (c) => {
  const currentUser = c.get("user");
  const user = await findUserById(c.env.DB, currentUser.id);
  if (!user) {
    return c.json({ error: "User not found" }, 404);
  }

  const formattedUser = formatUser(user, { includeEmail: true });
  return c.json({
    user: formattedUser,
    ...formattedUser,
  });
});
app.route("/api/v1/memos", memoRoutes);
app.route("/api/v1/users", userRoutes);
app.route("/api/v1/attachments", attachmentRoutes);
app.route("/api/v1/instance", instanceRoutes);
app.route("/api/v1/health", healthRoutes);
app.route("/api/v1/shortcuts", shortcutRoutes);
app.route("/api/v1/idps", idpRoutes);
app.route("/api/v1/ai", aiRoutes);
app.route("/api/v1/sse", sseRoutes);
app.route("/file", fileRoutes);
app.get("/u/:username", (c) => c.env.ASSETS.fetch(c.req.raw));
app.get("/u/:username/", (c) => c.env.ASSETS.fetch(c.req.raw));
app.route("/u", rssRoutes);
app.route("/explore", exploreRssRoutes);

// 静态资源兜底：run_worker_first = ["/*"] 后 Worker 排在最前，非 API 请求回落到 ASSETS
// （测试环境无 ASSETS 绑定时退回 notFound，保持原 404 JSON 行为）
app.get("*", (c) => {
  const path = new URL(c.req.url).pathname;
  if (path.startsWith("/api/") || path.startsWith("/file/")) return c.notFound();
  if (!c.env.ASSETS) return c.notFound();
  return c.env.ASSETS.fetch(c.req.raw);
});

app.notFound((c) => {
  return c.json({ code: 5, message: "Not Found", details: [] }, 404);
});

app.onError((err, c) => {
  if (err.message?.includes("Method Not Allowed")) {
    return c.json({ code: 12, message: "Method Not Allowed", details: [] }, 405);
  }
  console.error(err);
  return c.json({ code: 2, message: err.message || "Internal Server Error", details: [] }, 500);
});

export default app;
