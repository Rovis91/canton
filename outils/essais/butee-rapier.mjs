// node butee.mjs <chemin de dist/rapier.mjs>
import { pathToFileURL } from 'node:url'
const R = (await import(pathToFileURL(process.argv[2]).href)).default
await R.init()
function essai(nom, poser) {
  const w = new R.World({ x: 0, y: -9.81, z: 0 }); w.timestep = 1 / 60
  const a = w.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(0, 2, 0))
  const b = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0, 1.5, 0))
  w.createCollider(R.ColliderDesc.capsule(0.3, 0.05).setDensity(1000), b)
  const j = w.createImpulseJoint(R.JointData.spherical({ x: 0, y: 0, z: 0 }, { x: 0, y: 0.5, z: 0 }), a, b, true)
  poser(j); b.setAngvel({ x: 6, y: 3, z: 5 }, true)
  let max = 0
  for (let i = 0; i < 600; i++) { w.step(); max = Math.max(max, 2 * Math.acos(Math.min(1, Math.abs(b.rotation().w)))) }
  console.log(nom, (max * 180 / Math.PI).toFixed(1), '°', '| classe', j.constructor.name, '| type', R.JointType[j.type()])
  w.free()
}
essai('sans butée', () => {})
essai('butées ±0,5 rad', (j) => { for (const ax of [R.JointAxis.AngX, R.JointAxis.AngY, R.JointAxis.AngZ]) j.rawSet.jointSetLimits(j.handle, ax, -0.5, 0.5) })
