/* eslint-env mocha */

const assert = require('assert')
const { Vec3 } = require('vec3')
const Build = require('../lib/Build')

function makeMockWorld (floorY = 63) {
  const states = new Map()
  return {
    getBlockStateId (pos) {
      const key = `${pos.x},${pos.y},${pos.z}`
      return states.has(key) ? states.get(key) : (pos.y <= floorY ? 1 : 0)
    },
    setBlockStateId (pos, id) {
      states.set(`${pos.x},${pos.y},${pos.z}`, id)
    },
    getBlock (pos) {
      if (pos.y < 0) return null
      const id = this.getBlockStateId(pos)
      if (id === 0) return { name: 'air', stateId: 0, shapes: [] }
      return { name: 'stone', stateId: id, shapes: [[0, 0, 0, 1, 1, 1]] }
    }
  }
}

// 1. Schematic without explicit offset defaults cleanly to (0, 0, 0)
const stoneStateId = require('minecraft-data')('1.16.4').blocksByName.stone.defaultState
const schematic = {
  version: '1.16.4',
  size: new Vec3(2, 1, 1),
  palette: [0, stoneStateId],
  getBlockStateId (rel) {
    return rel.x === 0 ? stoneStateId : 0
  }
}

const world = makeMockWorld(63)
const build = new Build(schematic, world, new Vec3(10, 64, 10))
assert.strictEqual(build.actions.length, 1)
assert.strictEqual(build.actions[0].type, 'place')

// 2. removeAction on an object not in build.actions must not delete the last action
build.removeAction({ type: 'place', pos: new Vec3(999, 64, 999), state: stoneStateId })
assert.strictEqual(build.actions.length, 1)

// 3. updateBlock outside [min, max) skips rescanning actions
let worldReads = 0
const origGetState = world.getBlockStateId.bind(world)
world.getBlockStateId = (pos) => {
  worldReads++
  return origGetState(pos)
}
build.updateBlock(new Vec3(50, 64, 50))
assert.strictEqual(worldReads, 0)
build.updateBlock(new Vec3(10, 64, 10))
assert.ok(worldReads > 0)

// 4. getFacing handles blocks absent from facingData.json without throwing
build.blocks[999999] = { name: 'unknown_modern_block', material: 'rock' }
build.properties[999999] = { facing: 'north' }
assert.deepStrictEqual(build.getFacing(999999, 'north'), {
  facing: 'north',
  faceDirection: false,
  is3D: false
})

// 5. getPossibleDirections tolerates null neighbor blocks (unloaded chunks / below minY)
const lowBuild = new Build(schematic, world, new Vec3(10, 0, 10))
assert.doesNotThrow(() => {
  lowBuild.getPossibleDirections(stoneStateId, new Vec3(10, 0, 10))
})

console.log('mineflayer-builder unit tests passed')
