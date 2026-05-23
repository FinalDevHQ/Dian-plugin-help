export interface Config {
  command: string
  imageMode: boolean
  helpTemplate: string
  puppeteerUrl: string
  blacklist: string[]
  whitelist: string[]
  pluginWhitelist: string[]
}

export interface CommandMeta { name: string; pattern: string; description?: string; category?: string }

export interface PluginMeta {
  name: string
  description?: string
  icon?: string
  commands: CommandMeta[]
}

export const PLUGIN_NAME = "dian-help"
export const API = `/plugins/${PLUGIN_NAME}/api`
