# 本地 Mock API

请求均发往本机同源服务。

## 基础接口

- `GET /api/health` → `{ok: true, mode: "local-mock"}`。
- `GET /api/bootstrap` → `{user, gallery, packages}`。
- `GET /api/user` → 用户对象：`id, full_name, email, bio, credits, is_paid, avatar_url`。
- `PATCH /api/user`，请求 `{full_name, bio}` → 更新后的用户。不会允许通过此接口改积分。
- `GET /api/entities/Article?slug=...&all=true`：可按 slug 查询；默认仅返回已发布文章，`all=true` 包含草稿，供本地管理/预览。
- `GET /api/entities/SavedPrompt`：最新创作在前。
- `GET /api/entities/CreditLog`：积分变更流水。
- `GET /api/entities/Payment`：模拟支付记录。

所有实体查询统一返回 `{items: [...]}`。前端始终按该形状读取，解决原实现数组与 `.items` 混用问题。

## 文生图 / 图生图

`POST /api/functions/generate_image`

```json
{ "prompt": "清晨的光与建筑", "aspect_ratio": "4:5", "style": "dream" }
```

`POST /api/functions/edit_image`

```json
{
  "prompt": "改成暖色调",
  "image_url": "/media/<uuid>.png",
  "aspect_ratio": "1:1",
  "style": "warm"
}
```

- `prompt`：必填，1–2000 字符。
- `aspect_ratio`：`1:1`（1024×1024）、`4:5`（1024×1280）、`16:9`（1280×720）。
- `style`：`dream`、`warm`、`mono`。
- `image_url`：图生图必填，必须是先前上传到本机的图片路径；拒绝远程 URL。
- 老 contract 中的 `model / loras / negative_prompt / guidance_scale` 等真实模型参数未保留为 demo 功能。

响应保留原生成函数的核心格式：

```json
{
  "success": true,
  "imageData": "/media/<uuid>.svg",
  "allImages": ["/media/<uuid>.svg"],
  "creation": {
    "id": "...",
    "user_id": "demo-user",
    "prompt": "...",
    "image_url": "...",
    "thumbnail_url": "...",
    "image_size": "4:5",
    "media_type": "image",
    "model_used": "Local mock",
    "mode": "text-to-image",
    "style": "dream",
    "source_image": null,
    "created_date": "ISO timestamp"
  },
  "mock": true
}
```

本地接口会一起保存 `SavedPrompt` 和扣除 5 演示积分；前端不再额外保存，以免重复。生成是同步请求，无需模拟无意义的云任务轮询。余额不足返回 402。

`POST /api/functions/deleteSavedPrompt`，请求 `{id}` → `{success:true}`。只删除创作记录，不退积分；媒体文件保留至重置，避免破坏已引用文件。

## 上传

`POST /api/upload`：`{data:"data:image/png;base64,..."}` → `{file_url:"/media/<uuid>.png"}`。

支持 PNG、JPEG、WebP；原文件最大 5 MB；请求体上限 8 MB。前端验证图片能否解码，服务端检查格式标记。不支持 SVG 用户上传。素材通过本机 `/media/:filename` 获取。

## Journal

`POST /api/functions/journalApi`：

- `{action:"list"}` → `{items:[...]}`。
- `{action:"create",data:{title,slug,body,status,...}}` → `{success:true,article}`。
- `{action:"update",id,data:{...}}` → `{success:true,article}`。
- `{action:"delete",id}` → `{success:true,deleted_id}`。

文章沿用 `title, slug, subtitle, body, cover_image, published_date, author, tags, status, default_locale, translations, cta_path`。当前 demo 固定中文，正文为 Markdown，封面仅从本地 6 张素材中选择。标题/正文必填；slug 为小写英文、数字和连字符，重复返回 409。管理不需要认证，适用于本机演示。Markdown 不执行 HTML，不加载远程图片、不提供外站跳转。

## 模拟支付

`POST /api/functions/mockCheckout`

```json
{
  "package_id": "starter",
  "outcome": "success",
  "idempotency_key": "unique-request-id"
}
```

- 套餐从 `GET /api/bootstrap` 获取。
- `outcome`: `success / failure / cancel`。
- 返回 `{success:true,payment,user,mock:true}`。顶层 `success` 指请求已处理；实际支付演示结果看 `payment.status`。
- 仅 `success` 增加演示积分。三种结果均保存流水。
- 同一 `idempotency_key` 仅处理一次；重复请求返回首次记录。
- 无真实货币、订单提供商、密钥、支付跳转、webhook。

## 错误与存储

错误采用非 2xx HTTP 状态和 `{error:"可显示的说明"}`；前端显示错误并恢复操作按钮。可变数据在 `data/db.json`，写入串行化并通过临时文件原子替换。单进程、单用户设计；不要多进程共享同一 JSON 数据库。
