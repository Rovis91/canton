// À injecter avant le chargement (Page.addScriptToEvaluateOnNewDocument) : un faux verrouillage. Le vrai enferme la souris de Windows, même sans fenêtre.
export const SANS_SOURIS = `(() => {
  let tenu = null
  Object.defineProperty(Document.prototype, 'pointerLockElement', { get: () => tenu, configurable: true })
  const poser = (element) => { tenu = element; setTimeout(() => document.dispatchEvent(new Event('pointerlockchange'))) }
  Element.prototype.requestPointerLock = async function () { poser(this) }
  Document.prototype.exitPointerLock = () => poser(null)
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && tenu) poser(null) }, true)
})()`
