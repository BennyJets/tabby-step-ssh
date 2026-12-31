const { test } = require('node:test')
const assert = require('node:assert')
const { loginArgs, splitArgs } = require('../dist/args')

test('omits a blank provisioner', () => {
    assert.deepEqual(loginArgs({ identity: 'alice', provisioner: '', extraArgs: '' }), ['ssh', 'login', 'alice'])
})

test('adds the provisioner and additional arguments', () => {
    assert.deepEqual(
        loginArgs({ identity: ' alice ', provisioner: 'my sso', extraArgs: '--context lab' }),
        ['ssh', 'login', 'alice', '--provisioner', 'my sso', '--context', 'lab'],
    )
})

test('splits quoted arguments', () => {
    assert.deepEqual(
        splitArgs(` --root "C:\\my certs\\ca.crt"  --set='a b' x `),
        ['--root', 'C:\\my certs\\ca.crt', '--set=a b', 'x'],
    )
})
