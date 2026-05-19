// extract_kat.js — Parse PQCsignKAT_802_lvl1_p248_smart.rsp → kat_vectors.json
// Run once: node extract_kat.js
// Output: server/data/sqisign_kat_100.json

const fs = require('fs');
const path = require('path');

const RSP_FILE = path.join(__dirname, '../../..', 'KAT', 'PQCsignKAT_802_lvl1_p248_smart.rsp');
const OUT_FILE = path.join(__dirname, '../data', 'sqisign_kat_100.json');

// Ensure output dir exists
fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });

const content = fs.readFileSync(RSP_FILE, 'utf8');
const lines = content.split(/\r?\n/);

const vectors = [];
let current = {};

for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const eqIdx = trimmed.indexOf(' = ');
    if (eqIdx === -1) continue;

    const key = trimmed.substring(0, eqIdx).trim();
    const val = trimmed.substring(eqIdx + 3).trim();

    switch (key) {
        case 'count':
            if (current.count !== undefined) vectors.push(current);
            current = { count: parseInt(val) };
            break;
        case 'mlen':
            current.mlen = parseInt(val);
            break;
        case 'msg':
            current.msg = val.toLowerCase();
            break;
        case 'pk':
            current.pk = val.toLowerCase();
            break;
        case 'smlen':
            current.smlen = parseInt(val);
            break;
        case 'sm':
            current.sm = val.toLowerCase();
            break;
    }
}
// Push last
if (current.count !== undefined) vectors.push(current);

// Validate
const valid = vectors.filter(v => v.pk && v.sm && v.msg && v.smlen);
console.log(`Parsed ${vectors.length} total vectors, ${valid.length} complete.`);

// Derive just the signature part (sm without the appended message)
const SIG_BYTES = 157; // SMART_SIGNATURE_LEN for lvl1_p248 = 157 bytes = 314 hex chars
const processed = valid.map(v => ({
    count: v.count,
    mlen: v.mlen,
    smlen: v.smlen,
    pk: v.pk,           // 64 bytes = 128 hex chars
    sm: v.sm,           // sig + msg, smlen bytes
    msg: v.msg,         // mlen bytes
    // Extract just signature portion (first SMART_SIGNATURE_LEN bytes)
    sig: v.sm.substring(0, SIG_BYTES * 2),
}));

fs.writeFileSync(OUT_FILE, JSON.stringify({
    meta: {
        algo: 'SQISign-1D lvl1_p248 (Optimized Smart Compressed)',
        pkBytes: 64,
        sigBytes: SIG_BYTES,
        skBytes: 802,
        count: processed.length,
        source: 'PQCsignKAT_802_lvl1_p248_smart.rsp',
    },
    vectors: processed,
}, null, 2));

console.log(`Written ${processed.length} vectors to: ${OUT_FILE}`);
console.log(`Sample vector #0: pk=${processed[0].pk.substring(0, 16)}... smlen=${processed[0].smlen}`);
