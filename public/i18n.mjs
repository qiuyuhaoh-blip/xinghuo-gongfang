import connection from './review/connection-i18n.mjs'
import tracking from './review/tracking-i18n.mjs'
import inspection from './review/inspection-i18n.mjs'
import follow from './review/follow-i18n.mjs'
import capture from './review/capture-i18n.mjs'
import daily from './review/daily-i18n.mjs'
import review from './review/i18n.mjs'
import geoRounds from './review/geo-i18n.mjs'
import orders from './review/orders-i18n.mjs'
import desk from './desk/i18n.mjs'
import plan from './plan/i18n.mjs'
import imports from './imports/i18n.mjs'
import business from './i18n-business.mjs'
import productFacts from './i18n-product-facts.mjs'
import journey from './i18n-journey.mjs'
import diagnostics from './i18n-diagnostics.mjs'
import queries from './i18n-queries.mjs'
import citations from './i18n-citations.mjs'
import outcomes from './i18n-outcomes.mjs'
import shell from './i18n-shell.mjs'
import workflow from './i18n-workflow.mjs'
import table from './i18n-table.mjs'

// The order after zh-CN also defines the columns of the local dictionaries.
export const languages = Object.freeze({
  'zh-CN':'简体中文', 'zh-TW':'繁體中文', en:'English', ja:'日本語', ko:'한국어',
  es:'Español', fr:'Français', de:'Deutsch', 'pt-BR':'Português (Brasil)'
})
const codes = Object.keys(languages)
const storageKey = 'xinghuo.language'
const dictionary = Object.assign(Object.create(null), table, workflow, shell, queries, citations, outcomes, business, productFacts, journey, diagnostics, desk, plan, imports, review, geoRounds, orders, follow, capture, daily, inspection,tracking,connection)

export function resolveLocale(preferences = []) {
  for (const preference of preferences) {
    if (typeof preference !== 'string') continue
    const tag = preference.toLowerCase().replaceAll('_', '-')
    const base = tag.split('-')[0]
    if (base === 'zh') return /-(?:hant|hk|tw|mo)(?:-|$)/.test(tag) ? 'zh-TW' : 'zh-CN'
    if (base === 'pt') return 'pt-BR'
    if (codes.includes(base)) return base
  }
  return 'zh-CN'
}

function initialLanguage() {
  if (typeof document === 'undefined') return 'zh-CN'
  try {
    const saved = localStorage.getItem(storageKey)
    if (codes.includes(saved)) return saved
  } catch { /* Browser storage can be disabled. */ }
  return resolveLocale(navigator.languages?.length ? navigator.languages : [navigator.language])
}
let active = initialLanguage()
export function locale() { return active }
export function setLocale(code) {
  if (!codes.includes(code)) return false
  active = code
  if (typeof document !== 'undefined') {
    document.documentElement.lang = active
    try { localStorage.setItem(storageKey, active) } catch { /* Use this tab only. */ }
  }
  return true
}

// Translate known UI literals only. Values are interpolated once and never translated.
export function t(key, ...args) {
  const template = active === 'zh-CN' ? key : dictionary[key]?.[codes.indexOf(active) - 1] ?? key
  if (!args.length || typeof template !== 'string') return template
  return template.replace(/\{(\d+)\}/g, (original, index) => args[index] == null ? original : String(args[index]))
}
export function languageMenu(id) {
  const label=t('界面语言')
  return `<label class="languageChoice" title="${label}">
    <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4.2" ry="9"/><path d="M3 12h18M5 6.5q7 3 14 0M5 17.5q7-3 14 0"/></svg>
    <span class="languageName" aria-hidden="true">${languages[active]}</span><span class="languageShort" aria-hidden="true">${({'zh-CN':'简','zh-TW':'繁','pt-BR':'PT'})[active] || active.toUpperCase()}</span>
    <svg aria-hidden="true" viewBox="0 0 10 6" width="10" height="6" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M1 1l4 4 4-4"/></svg>
    <select id="${id}" aria-label="${label}" data-language>${codes.map(code=>`<option value="${code}" lang="${code}"${code===active?' selected':''}>${languages[code]}</option>`).join('')}</select></label>`
}
