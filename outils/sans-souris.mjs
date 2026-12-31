// À injecter avant le chargement (Page.addScriptToEvaluateOnNewDocument) : un faux verrouillage. Le vrai enferme la souris de Windows, même sans fenêtre.
export const SANS_SOURIS = `(() => {
  let tenu = null
  Object.defineProperty(Document.prototype, 'pointerLockElement', { get: () => tenu, configurable: true })
  const poser = (element) => { tenu = element; setTimeout(() => document.dispatchEvent(new Event('pointerlockchange'))) }
  Element.prototype.requestPointerLock = async function () { poser(this) }
  Document.prototype.exitPointerLock = () => poser(null)
  // Comme Chrome : Échap la rend à l'appui, et au relâchement si elle a été reprise entre-temps.
  let enfoncee = false
  addEventListener('keydown', (e) => { if (e.code === 'Escape') { enfoncee = true; if (tenu) poser(null) } }, true)
  addEventListener('keyup', (e) => { if (e.code === 'Escape' && enfoncee) { enfoncee = false; if (tenu) poser(null) } }, true)
})()`
