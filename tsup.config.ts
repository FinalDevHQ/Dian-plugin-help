import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  target: "node20",
  outDir: "dist",
  clean: true,
  dts: false,
  sourcemap: false,
  // ⚠️ 注意：@myfinal/plugin-runtime 必须保持 external！
  // help 插件需要使用宿主进程注入的 ctx.dian 只读视图读取插件和指令快照。
  // 如果把 runtime 打进 bundle，类型虽然能编译，但运行时容易拿到错误的宿主边界。
  external: ["@myfinal/plugin-runtime"],
  // reflect-metadata 是幂等的全局 polyfill，打包进来无副作用，便于单文件分发。
  noExternal: ["reflect-metadata"],
  // UI 由 Vite 单独构建到 dist/public/，此处无需 cpSync
});
