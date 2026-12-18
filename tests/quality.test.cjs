// Run offline with node --test tests/quality.test.cjs
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { runInNewContext } = require('node:vm')

const script = readFileSync(join(__dirname, '../ui/embed-bridge.js'), 'utf8')
const origin = 'https://app.feather.tube'
function frame(host = 'www.youtube-nocookie.com') {
  let listener, state, preferred = 'auto'
  const calls = []
  const parent = { postMessage(message, target) {
    assert.equal(target, origin)
    state = message.ftQualityState
  }}
  const mp = {
    getAvailableQualityLevels: () => ['hd1080', 'medium', 'medium', 'auto'],
    getPlaybackQuality: () => 'medium',
    getPreferredQuality: () => preferred,
    setPlaybackQualityRange: (low, high) => calls.push([low, high]),
    setPlaybackQuality: level => { preferred = level }
  }
  runInNewContext(script, {
    location: { origin: 'https://' + host, pathname: '/embed/aqz-KE-bpKQ' },
    parent, top: parent,
    window: { addEventListener(type, fn) { if (type === 'message') listener = fn } },
    document: {
      addEventListener() {},
      getElementById: id => id === 'movie_player' ? mp : null,
      querySelector: () => ({videoHeight: 360, videoWidth: 640})
    },
    clearTimeout() {}, setTimeout() {}, setInterval() {}
  })
  function send(data, overrides = {}) {
    listener({ origin, source: parent, data, ...overrides })
    return state
  }
  return { send, calls, mp }
}
const set = (level, request) => ({ftQuality:'set', level, request})

for (const host of ['www.youtube.com', 'www.youtube-nocookie.com']) {
  test(host + ' reports actual resolution separately from preference and restores Auto', () => {
    const { send, calls } = frame(host)
    assert.deepEqual([...send({ftQuality:'query'}).levels], ['hd1080','medium'])
    const hd = send(set('hd1080', 1))
    assert.equal(hd.preferred, 'hd1080')
    assert.equal(hd.current, 'medium')
    assert.equal(hd.size, 360)
    assert.equal(send(set('auto', 2)).preferred, 'auto')
    assert.deepEqual(calls, [['hd1080','hd1080'],['auto','auto']])
  })
}
test('rejects unrelated senders, unavailable formats and stale commands', () => {
  const { send, calls } = frame()
  send(set('hd1080', 1), {origin:'https://example.org'})
  send(set('hd1080', 1), {source:{}})
  assert.equal(send(set('hd2160', 2)).failed, true)
  send(set('hd1080', 1))
  assert.deepEqual(calls, [])
})
test('reports unavailable control if YouTube changes the player methods', () => {
  const { send, calls, mp } = frame()
  delete mp.setPlaybackQualityRange
  const state = send(set('hd1080', 1))
  assert.equal(state.writable, false)
  assert.equal(state.failed, true)
  assert.deepEqual(calls, [])
})

test('only the current video can restart the quality command sequence', () => {
  const { send, calls, mp } = frame()
  mp.getOption = () => null
  mp.getVideoData = () => ({video_id:'XKHEtdqhLK8'})
  send(set('hd1080', 3))
  send({ftReset:'aqz-KE-bpKQ'})
  send(set('medium', 1))
  assert.equal(calls.length, 1)
  send({ftReset:'XKHEtdqhLK8'}, {origin:'https://example.org'})
  send(set('medium', 1))
  assert.equal(calls.length, 1)
  send({ftReset:'XKHEtdqhLK8'})
  send(set('medium', 1))
  assert.deepEqual(calls, [['hd1080','hd1080'],['medium','medium']])
})

