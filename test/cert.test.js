const { test } = require('node:test')
const assert = require('node:assert')
const { execFileSync } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { parseCerts, findValidCerts } = require('../dist/cert')

const findValidCert = (certs, identity) => findValidCerts(certs, identity)[0]

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'step-ssh-'))
process.on('exit', () => fs.rmSync(dir, { recursive: true }))
const keygen = (...args) => execFileSync('ssh-keygen', ['-q', ...args], { cwd: dir, stdio: 'pipe' })
keygen('-t', 'ed25519', '-N', '', '-f', 'ca')

let n = 0
function cert (type, validity, ...extra) {
    const name = `key${n++}`
    keygen('-t', type, '-N', '', '-C', 'some comment', '-f', name)
    keygen('-s', 'ca', '-I', 'me@example.com', '-n', 'root,alice', '-V', validity, ...extra, `${name}.pub`)
    return fs.readFileSync(path.join(dir, `${name}-cert.pub`), 'utf-8')
}

for (const type of ['ed25519', 'ecdsa', 'rsa']) {
    test(`parses ${type} certs`, () => {
        const [c] = parseCerts(cert(type, '-1m:+1h'))
        assert.equal(c.keyId, 'me@example.com')
        assert.deepEqual(c.principals, ['root', 'alice'])
        assert.equal(c.comment, 'some comment')
        assert.ok(Math.abs(c.validBefore - Date.now() / 1000 - 3600) < 10)
    })
}

test('matches by principal, key ID and comment only', () => {
    const certs = parseCerts(cert('ed25519', '-1m:+1h'))
    assert.ok(findValidCert(certs, 'alice'))
    assert.ok(findValidCert(certs, 'me@example.com'))
    assert.ok(findValidCert(certs, 'some comment'))
    assert.equal(findValidCert(certs, 'someone'), undefined)
})

test('rejects expired and not yet valid certs', () => {
    assert.equal(findValidCert(parseCerts(cert('ed25519', '-2h:-1h')), 'alice'), undefined)
    assert.equal(findValidCert(parseCerts(cert('ed25519', '+1h:+2h')), 'alice'), undefined)
})

test('accepts certs that never expire', () => {
    assert.ok(findValidCert(parseCerts(cert('ed25519', 'always:forever')), 'alice'))
})

test('finds a valid cert after an expired one', () => {
    assert.ok(findValidCert(parseCerts(cert('ed25519', '-2h:-1h') + cert('ed25519', '-1m:+1h')), 'alice'))
})

test('tells apart certs with the same contents', () => {
    const certs = parseCerts(cert('ed25519', '-1m:+1h') + cert('ed25519', '-1m:+1h'))
    assert.equal(findValidCerts(certs, 'alice').length, 2)
    assert.notEqual(certs[0].blob, certs[1].blob)
})

test('ignores host certs, plain keys and garbage', () => {
    const plain = fs.readFileSync(path.join(dir, 'ca.pub'), 'utf-8')
    const truncated = cert('ed25519', '-1m:+1h').slice(0, 120)
    assert.deepEqual(parseCerts(cert('ed25519', '-1m:+1h', '-h')), [])
    assert.deepEqual(parseCerts(`${plain}\n${truncated}\nThe agent has no identities.\n`), [])
})
