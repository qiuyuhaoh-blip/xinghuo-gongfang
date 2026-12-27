import {t} from '../i18n.mjs'
const messages={
  not_configured:'未配置只读连接。可导入搜索报表。',
  invalid_input:'请填写不含参数和登录信息的公开 HTTPS 网址。',
  invalid_dates:'请核对日期，两期均须结束。',
  unauthorized:'授权不可用，请更新只读授权。',
  forbidden:'授权不可用，请更新只读授权。',
  property_mismatch:'目标网址不同。',
  rate_limited:'网站限制了请求，请稍后再试。',
  too_large:'页面超过读取上限。',
  busy:'已有检查在进行。',
  timeout:'读取超时，请稍后再试。',
  aborted:'已停止检查。'
}
export const syncMessage=code=>t(Object.hasOwn(messages,code)?messages[code]:'无法读取网站，请检查网络。')
