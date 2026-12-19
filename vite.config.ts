import { execFileSync } from 'node:child_process'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'

function buildCommit(): string {
  const sha = process.env.GITHUB_SHA
  if (sha && /^[0-9a-f]{40}$/i.test(sha)) return sha
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    return 'local'
  }
}

function deploymentVersion(): Plugin {
  const commit = buildCommit()
  return {
    name: 'deployment-version',
    transformIndexHtml() {
      return [{ tag: 'meta', attrs: { name: 'build-commit', content: commit }, injectTo: 'head' }]
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.txt', source: commit + '\n' })
    },
  }
}

export default defineConfig({
  plugins: [vue(), deploymentVersion()],
  base: './',
})
