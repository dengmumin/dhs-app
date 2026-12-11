# DHS 工具箱开发指南

## 代码位置

- `src/` 存放三端共用的 Vue 3 和 TypeScript 界面与应用逻辑。周计划的 Excel 读写和分组在 `src/weekly-excel/`，文件整理入口在 `src/WeeklyExcel.vue`。检查更新的逻辑在 `src/updates.ts`。
- `src-tauri/`、`android/`、`harmony/` 分别是 Windows、Android 和鸿蒙工程。系统文件选择、另存和打开更新链接通过各端的原生能力实现。
- 鸿蒙工程使用不含中文字符的检出路径。在仓库根目录运行 `npm run harmony:sync` 后，用 DevEco Studio 打开其中的 `harmony/`。

## 周计划转换

- 在本机读取来源 `.xlsx` 的 `Sheet1`。保留现有表头别名、合并版块的继承规则、周次推断和待确认分组流程。源文件只读，导出为独立的「整理版」工作簿。
- 修改转换时，用代表性工作簿核对导入行数、分组顺序和导出结果。重新打开输出文件，检查表头、合并单元格和事项数。使用脱敏样表，学校原始工作簿留在仓库之外。

## 检查

- 首次安装用 `npm ci`，Web 开发用 `npm run dev`。共用代码改动运行 `npm run build`，该命令包含 TypeScript 检查。
- 修改打包资源时运行受影响平台的同步命令。Android 用 `npm run android:sync`，鸿蒙用 `npm run harmony:sync`。修改原生文件操作时，在对应平台验证选择文件、取消操作和保存。
- 依赖和打包命令见 [README](README.md)。通过同步命令生成 `dist/`、`dist-harmony/` 和各端复制的 Web 资源。

## 发布

- 发行版本用 `vX.Y.Z` 标签。发布前用 `node scripts/check-release-version.mjs vX.Y.Z` 核对各端版本；Android 和鸿蒙的 `versionCode` 随发行版递增。
- 保持各端应用标识、移动端签名身份和更新链接依赖的 Release 文件名稳定。签名材料和密码保存在受控存储或 GitHub Actions Secrets 中。
- Windows 和 Android 由 [发布工作流](.github/workflows/release.yml) 构建。鸿蒙的 DevEco Studio 构建、签名及分发按 [README](README.md#发布版本) 操作。
