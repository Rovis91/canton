import { expect, test } from 'vitest'
import { choisirLaVoix } from './voix.ts'

test('la voix de Canton d’abord, puis une autre chinoise ; jamais une autre langue', () => {
  const voix = (lang: string, name = lang) => ({ lang, name })
  expect(choisirLaVoix([voix('fr-FR'), voix('zh-CN'), voix('zh-TW'), voix('zh-HK')])?.lang).toBe('zh-HK')
  expect(choisirLaVoix([voix('zh-HK', 'HiuGaai'), voix('zh_HK', 'WanLung')])?.name).toBe('WanLung')
  expect(choisirLaVoix([voix('fr-FR'), voix('zh-CN')])?.lang).toBe('zh-CN')
  expect(choisirLaVoix([voix('fr-FR'), voix('en-GB')])).toBeUndefined()
  expect(choisirLaVoix([])).toBeUndefined()
})
