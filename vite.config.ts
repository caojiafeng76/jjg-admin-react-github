import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

import viteCompression from 'vite-plugin-compression'

import mkcert from 'vite-plugin-mkcert'
import { syneyDeliveryOrderProxy } from './server/viteSyneyDeliveryOrderProxy'
import { syneyStoreReportProxy } from './server/viteSyneyStoreReportProxy'
import { youmaiPurchaseOrderProxy } from './server/viteYoumaiPurchaseOrderProxy'

function supabasePreconnect(env: Record<string, string>) {
  const rawUrl
    = env.VITE_REACT_APP_SUPABASE_PROXY_URL?.trim()
      || env.VITE_REACT_APP_SUPABASE_URL?.trim()
  let origin: string | null = null

  if (rawUrl) {
    try {
      origin = new URL(rawUrl).origin
    }
    catch {
      origin = null
    }
  }

  return {
    name: 'supabase-preconnect',
    transformIndexHtml() {
      if (!origin) {
        return []
      }

      return [
        {
          tag: 'link',
          attrs: { rel: 'dns-prefetch', href: origin },
          injectTo: 'head' as const,
        },
        {
          tag: 'link',
          attrs: { rel: 'preconnect', href: origin, crossorigin: '' },
          injectTo: 'head' as const,
        },
      ]
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    server: {
      host: true, // 必须开启，以支持局域网访问
      https: {}, // 开启 HTTPS 模式
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        '@ui': fileURLToPath(new URL('./src/ui', import.meta.url)),
        '@features': fileURLToPath(new URL('./src/features', import.meta.url)),
        '@hooks': fileURLToPath(new URL('./src/hooks', import.meta.url)),
        '@services': fileURLToPath(new URL('./src/services', import.meta.url)),
        '@contexts': fileURLToPath(new URL('./src/contexts', import.meta.url)),
        '@pages': fileURLToPath(new URL('./src/pages', import.meta.url)),
        '@utils': fileURLToPath(new URL('./src/utils', import.meta.url)),
        '@assets': fileURLToPath(new URL('./src/assets', import.meta.url)),
        '@syney': fileURLToPath(
          new URL('./src/features/syney', import.meta.url),
        ),
        '@rc-component/util': fileURLToPath(
          new URL('./node_modules/@rc-component/util', import.meta.url),
        ),
      },
      dedupe: ['react', 'react-dom', '@rc-component/util'],
      extensions: ['.js', '.ts', '.jsx', '.tsx', '.json'],
    },
    plugins: [
      react(),
      mkcert(),
      supabasePreconnect(env),
      syneyStoreReportProxy(env),
      syneyDeliveryOrderProxy(env),
      youmaiPurchaseOrderProxy(env),
      viteCompression({
        algorithm: 'gzip',
        threshold: 1024,
        deleteOriginFile: false,
      }),
    ],
    // Use Lightning CSS for minification to avoid noisy warnings from esbuild
    build: {
      cssMinify: 'lightningcss',
      manifest: true,
      // Excel workers and spreadsheet libraries are intentionally large and loaded on demand.
      chunkSizeWarningLimit: 900,
      // Vite 8 (Rolldown) 手动分包：manualChunks 已移除/弃用，改用 codeSplitting.groups。
      // 通过 tags: ['$initial'] + includeDependenciesRecursively: false 严格限制仅入口静态链路
      // 依赖进入首屏 vendor chunk，防止 react-dom/server、@rc-component/table|picker、dayjs 插件
      // 等懒加载模块被递归吸回首屏。
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              // React 生态核心：入口与所有页面共享（显式排除 react-dom/server，避免按需打印依赖回流首屏）
              {
                name: 'vendor-react',
                test: /node_modules[\\/](?:react|react-dom(?!.*server)|scheduler|react-router|react-router-dom|zustand)[\\/]/,
                priority: 30,
                tags: ['$initial'],
              },
              // 日期库核心及中文 locale（优先级高于 antd 依赖，避免被 @rc-component/picker 吸走）
              {
                name: 'vendor-dayjs',
                test: /node_modules[\\/]dayjs[\\/]/,
                priority: 25,
                tags: ['$initial'],
              },
              // 入口实际静态引用的 antd 核心组件（仅 $initial 链路，表格/选择器/表单等按路由懒加载）
              {
                name: 'vendor-antd-core',
                test: /node_modules[\\/]antd[\\/]es[\\/]/,
                priority: 20,
                tags: ['$initial'],
              },
              // 入口实际静态引用的 antd 运行时基础依赖（@ant-design/cssinjs、@rc-component/util 等）
              {
                name: 'vendor-antd-deps',
                test: /node_modules[\\/](?:@ant-design|@rc-component|rc-|@babel[\\/]runtime)[\\/]/,
                priority: 15,
                tags: ['$initial'],
              },
              // 服务端状态与数据请求
              {
                name: 'vendor-query',
                test: /node_modules[\\/]@tanstack[\\/]/,
                priority: 15,
              },
              {
                name: 'vendor-supabase',
                test: /node_modules[\\/]@supabase[\\/]/,
                priority: 15,
              },
            ],
          },
        },
      },
    },
  }
})
