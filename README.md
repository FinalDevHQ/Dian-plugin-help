# Dian Help 插件

> 发送可配置的 help 指令，自动列出当前 Dian 实例所有已注册的指令。

## 功能

- 自动收集所有已启用插件的指令，按分类分组展示
- 支持自定义触发指令（默认 `help`）
- 附带 Web UI 管理面板：实时预览指令列表、修改触发词、搜索筛选

## 安装

```bash
npm install
npm run pack
```

生成 `dian-help.zip` 后，在 Dian Web UI → 插件 → 上传插件 即可安装。

## 使用

默认触发词：`help`

用户发送 `help` 后，机器人返回所有已注册指令列表。

## Web UI

```bash
npm run dev:ui    # 开发模式，端口 5173，自动代理 API 到 3000
npm run dev:plugin # 后端 watch 模式
```

UI 功能：
- 修改触发指令（改后立即生效）
- 按分类浏览所有指令
- 搜索框按名称/描述筛选
- 每 8 秒自动刷新

## API

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/plugins/dian-help/api/config` | 获取当前配置 |
| POST | `/plugins/dian-help/api/config` | 更新触发指令 |
| GET | `/plugins/dian-help/api/commands` | 获取所有已注册指令 |

## 源码结构

```
src/
  index.ts      # 插件主体（装饰器、指令注册、路由）
  config.ts     # 配置管理（load/save）
  version.ts    # 版本号自动读取
ui/
  App.tsx       # React 管理面板
  index.css     # Slate 色系样式
  vite.config.ts
```
