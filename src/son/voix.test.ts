import { expect, test } from 'vitest'
import { choisirLaVoix, choisirLeRepli } from './voix.ts'

test('la voix de Canton d’abord, puis une autre chinoise ; jamais une autre langue', () => {
  const voix = (lang: string, name = lang) => ({ lang, name })
  expect(choisirLaVoix([voix('fr-FR'), voix('zh-CN'), voix('zh-TW'), voix('zh-HK')])?.lang).toBe('zh-HK')
  expect(choisirLaVoix([voix('zh-HK', 'HiuGaai'), voix('zh_HK', 'WanLung')])?.name).toBe('WanLung')
  expect(choisirLaVoix([voix('fr-FR'), voix('zh-CN')])?.lang).toBe('zh-CN')
  expect(choisirLaVoix([voix('fr-FR'), voix('en-GB')])).toBeUndefined()
  expect(choisirLaVoix([])).toBeUndefined()
})

test('sans voix chinoise, une autre parle quand même : l’allemande d’abord, d’homme si elle y est', () => {
  const [hedda, stefan, julie] = [{ lang: 'de-DE', name: 'Microsoft Hedda' }, { lang: 'de-DE', name: 'Microsoft Stefan' }, { lang: 'fr-FR', name: 'Microsoft Julie' }]
  expect(choisirLeRepli([julie, hedda, stefan])).toBe(stefan)
  expect(choisirLeRepli([julie, hedda])).toBe(hedda)
  expect(choisirLeRepli([{ lang: 'pl-PL', name: 'Paulina' }, julie])).toBe(julie)
  expect(choisirLeRepli([])).toBeUndefined()
})
