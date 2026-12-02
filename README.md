# Homepage Graphite — 极简毛玻璃增强导航页

基于开源项目 [gethomepage/homepage](https://github.com/gethomepage/homepage)（`v2.8.0`，GPL-3.0）构建的**零源码编译增强扩展版**。

无需重新构建 Next.js 镜像，通过挂载运行时补丁与主题配置，即可直接获得**深色磨砂玻璃 UI、分组筛选、卡片在线编辑与拖拽排序、本地图标上传、收藏与最近访问、站内快捷检索**等能力。

---

## 功能预览

### 1. 极简毛玻璃主页与系统状态
![首页总览](docs/images/01-overview.png)

### 2. 所见即所得编辑与拖拽排序
![分组与拖拽编辑](docs/images/02-edit-drag.png)

### 3. 全字段卡片编辑器与图标托管
![卡片自定义编辑](docs/images/03-card-editor.png)

### 4. 站内快捷检索
![站内快捷检索](docs/images/04-quick-search.png)

---

## 快速部署

1. 克隆仓库并进入目录：
   ```bash
   git clone <your-repo-url>
   cd homepage-graphite
   ```

2. 按需修改 `docker-compose.yml` 中的 `HOMEPAGE_ALLOWED_HOSTS`（填入你的访问域名或 `IP:8090`）：
   ```yaml
   environment:
     HOMEPAGE_ALLOWED_HOSTS: "localhost:8090,127.0.0.1:8090,192.168.1.100:8090"
   ```

3. 启动服务：
   ```bash
   docker compose up -d
   ```

4. 浏览器访问 `http://localhost:8090`，点击右上角 `✎` 即可在线增删分组、编辑卡片、拖拽排序或更换背景壁纸。

---

## 目录说明

- `nav-first/`：Next.js 运行时首屏渲染与在线编辑器补丁
- `config/`：站点分组配置（`services.yaml`、`nav-editor.json`、`settings.yaml`、`widgets.yaml`、`custom.css`、`custom.js`）
- `icons/`：内置 24 个常用公网站点本地 SVG 图标与默认壁纸
- `docker-compose.yml`：一键挂载官方 `v2.8.0` 镜像的编排文件

## 开源协议与致谢

- 底层项目：[gethomepage/homepage](https://github.com/gethomepage/homepage)（`v2.8.0`）
- 本项目沿用 **GPL-3.0** 开源协议，详见 [LICENSE](LICENSE)。
