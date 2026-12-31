export interface SSHCert {
    /** Base64 contents, unique for every issued cert */
    blob: string
    keyId: string
    principals: string[]
    comment: string
    /** Unix seconds. Infinity for certs that never expire */
    validAfter: number
    validBefore: number
}

const USER_CERT = 1
const FOREVER = 0xffffffffffffffffn

/** Number of key-specific fields between the nonce and the serial (PROTOCOL.certkeys) */
const KEY_FIELDS: Record<string, number> = {
    'ssh-rsa-cert-v01@openssh.com': 2,
    'ssh-ed25519-cert-v01@openssh.com': 1,
    'ecdsa-sha2-nistp256-cert-v01@openssh.com': 2,
    'ecdsa-sha2-nistp384-cert-v01@openssh.com': 2,
    'ecdsa-sha2-nistp521-cert-v01@openssh.com': 2,
    'sk-ssh-ed25519-cert-v01@openssh.com': 2,
    'sk-ecdsa-sha2-nistp256-cert-v01@openssh.com': 3,
}

class Reader {
    private offset = 0
    constructor (private buf: Buffer) { }

    get done (): boolean { return this.offset >= this.buf.length }

    u32 (): number {
        const value = this.buf.readUInt32BE(this.offset)
        this.offset += 4
        return value
    }

    u64 (): bigint {
        const value = this.buf.readBigUInt64BE(this.offset)
        this.offset += 8
        return value
    }

    bytes (): Buffer {
        const length = this.u32()
        if (this.offset + length > this.buf.length) {
            throw new RangeError('Truncated SSH certificate')
        }
        this.offset += length
        return this.buf.subarray(this.offset - length, this.offset)
    }
}

function parseLine (line: string): SSHCert|null {
    const [type, blob, ...comment] = line.trim().split(' ')
    const keyFields = KEY_FIELDS[type]
    if (!keyFields || !blob) {
        return null
    }
    try {
        const r = new Reader(Buffer.from(blob, 'base64'))
        // type, nonce, key
        for (let i = 0; i < 2 + keyFields; i++) {
            r.bytes()
        }
        r.u64() // serial
        if (r.u32() !== USER_CERT) {
            return null
        }
        const keyId = r.bytes().toString()
        const principals: string[] = []
        const list = new Reader(r.bytes())
        while (!list.done) {
            principals.push(list.bytes().toString())
        }
        const validAfter = Number(r.u64())
        const before = r.u64()
        return {
            blob,
            keyId,
            principals,
            comment: comment.join(' '),
            validAfter,
            validBefore: before === FOREVER ? Infinity : Number(before),
        }
    } catch {
        return null
    }
}

/** Parses user certificates out of `ssh-add -L` output, ignoring plain keys */
export function parseCerts (output: string): SSHCert[] {
    return output.split('\n').map(parseLine).filter((x): x is SSHCert => !!x)
}

/** `step` labels the agent key with the identity, so match on that as well as the cert contents */
export function findValidCerts (certs: SSHCert[], identity: string, now = Date.now() / 1000): SSHCert[] {
    return certs.filter(c =>
        (c.comment === identity || c.keyId === identity || c.principals.includes(identity)) &&
        c.validAfter <= now && now < c.validBefore,
    )
}
