export const SIDE = { CT: 'CT', T: 'T' }
export const PLAYER_RADIUS = .3
export const LIMITS = { round: 90, plant: 3, defuse: 5, fuse: 35, win: 5, swap: 4, prep: 4, result: 3, intel: 5 }
export const WEAPONS = {
  pistol:   { name: '手枪',   model: 'P12',    damage: 25, rate: 4,   mag: 12, reserve: 48, reload: 1.4, range: 23, falloff: 9,  floor: .56, spread: .024, bloom: .021, recoil: .10, pellets: 1 },
  smg:      { name: '冲锋枪', model: 'VX-9',   damage: 18, rate: 11,  mag: 30, reserve: 120,reload: 1.8, range: 23, falloff: 8,  floor: .42, spread: .043, bloom: .014, recoil: .08, pellets: 1 },
  rifle:    { name: '步枪',   model: 'AR-34',  damage: 34, rate: 7.5, mag: 25, reserve: 100,reload: 2.2, range: 36, falloff: 17, floor: .68, spread: .019, bloom: .021, recoil: .18, pellets: 1 },
  shotgun:  { name: '霰弹枪', model: 'SG-8',   damage: 14, rate: 1.5, mag: 6,  reserve: 24, reload: 2.5, range: 14, falloff: 3,  floor: .26, spread: .14,  bloom: .022, recoil: .26, pellets: 8 },
  sniper:   { name: '狙击枪', model: 'SR-100', damage: 100,rate: .8,  mag: 5,  reserve: 20, reload: 2.8, range: 52, falloff: 33, floor: .85, spread: .005, bloom: .035, recoil: .32, pellets: 1 }
}
export const PRESETS = {
  A: { label: '硬核', speed: 3.8, movePenalty: .245, aiReaction: .2,  fov: 120, rifle: [34, 7.5] },
  B: { label: '均衡', speed: 4.5, movePenalty: .142, aiReaction: .35, fov: 120, rifle: [21, 7.5] },
  C: { label: '休闲', speed: 5.5, movePenalty: .077, aiReaction: .5,  fov: 120, rifle: [15, 6.45] }
}
export function config(preset = 'B') {
  const p = PRESETS[preset] ?? PRESETS.B
  const guns = structuredClone(WEAPONS)
  const [damage, rate] = p.rifle
  Object.assign(guns.rifle, { damage, rate })
  return { ...p, preset, zoom: 1, spreadScale: 1, aiDifficulty: 1, guns, limits: { ...LIMITS } }
}
export function ttk(gun, health = 100, damage = gun.damage) {
  return (Math.ceil(health / (damage * gun.pellets)) - 1) / gun.rate
}
