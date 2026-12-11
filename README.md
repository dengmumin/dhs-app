# DHS 工具箱

周计划整理读取来源 Excel 的 `Sheet1`，按星期、全周和会议归组。可以核对、编辑及排序，也可以复制事项到学期重点。导出为带分组和合并单元格的「整理版」工作表。手动计划提供日期视图、备注和完成进度。

手机端可以从整理预览打开系统分享面板，选择已安装且支持接收 Excel 附件的微信或企业微信。Windows 端使用「复制 Excel 附件」，再在聊天窗口粘贴。

转换在本机进行。手动计划与文件整理预览各自独立，手动计划保存在当前设备。

## 安装和更新

在 GitHub Releases 的最新正式版本下载对应安装包。应用启动时检查版本，也可以点击「检查更新」。发现新版后可下载安装包，由系统完成覆盖安装。

| 平台 | 安装包 |
| --- | --- |
| Windows（x64） | `DHS-Windows-Setup.exe` |
| Android | `DHS-Android.apk` |
| 鸿蒙 | `DHS-Harmony.hap` |

[GitHub Releases](https://github.com/dengmumin/dhs-app/releases)

[网页版](https://dengmumin.github.io/dhs-app/)支持选择或拖入本机 Excel 文件。在 Android Chrome 的浏览器菜单中安装「DHS 工具箱网页版」后，可以从微信或企业微信的系统分享菜单导入单个 25 MB 以内的 `.xlsx` 附件。文件在浏览器内处理。

## 本地运行

安装 Node.js 20.19+ 或 22.12+，在仓库根目录运行。

```powershell
npm ci
npm run dev
```

使用 Vite 输出的本地地址打开应用。`npm run check` 执行类型检查，`npm run build` 生成通用 Web 资源到 `dist/`。

## 原生应用

| 平台 | 工具 | 开发与打包 |
| --- | --- | --- |
| Windows | Rust MSVC 工具链、带 C++ 桌面开发工作负载的 Visual Studio Build Tools、WebView2 | `npm run windows:dev` 启动桌面应用。 `npm run windows:build` 生成 NSIS 安装包，输出位于 `src-tauri/target/release/bundle/nsis/`。 |
| Android | Android Studio、JDK 21、Android SDK 35、WebView 100 或以上 | `npm run android:open` 构建 Web 资源、同步并打开 Android Studio。可用 IDE 运行，或在 `android/` 运行 `./gradlew.bat assembleDebug` 生成调试 APK。 |
| 鸿蒙 | DevEco Studio、HarmonyOS NEXT SDK API 12 或兼容版本 | 运行 `npm run harmony:sync`，然后在 DevEco Studio 打开 `harmony/`。通过 IDE 构建 HAP，配置签名后可在设备上运行。修改 Web 代码后重新同步。 |

共用页面和业务逻辑位于 `src/`。Windows、Android 和鸿蒙工程分别位于 `src-tauri/`、`android/` 和 `harmony/`。鸿蒙构建将脚本和样式内联到 HTML，供 ArkWeb 从应用资源加载。鸿蒙端的计划数据写入应用沙箱。

## 发布版本

同步更新 `package.json`、`package-lock.json`、`src-tauri/Cargo.toml`、`src-tauri/tauri.conf.json`、`android/app/build.gradle` 和 `harmony/AppScope/app.json5`。移动端版本号为 `主版本 × 10000 + 次版本 × 100 + 修订号`。先用 `node scripts/check-release-version.mjs v0.1.0` 检查版本号，发布时使用实际版本的标签。

推送 `vX.Y.Z` 后，GitHub Actions 构建 Windows，并在配置 `DHS_ANDROID_KEYSTORE_B64` 和 `DHS_ANDROID_KEYSTORE_PASSWORD` 两项仓库密码后构建签名 APK。Android 每次发布都使用同一个 PKCS#12 签名密钥，别名为 `dhs-app`。Windows 安装包当前使用 NSIS。

鸿蒙使用 DevEco Studio 和鸿蒙发行签名构建可分发的 HAP，将其命名为 `DHS-Harmony.hap` 后上传到同版本的 Release。新版应保持相同的应用标识和升级所需的签名身份。只连接调试设备使用的 HAP 不适合作为公开安装包。
