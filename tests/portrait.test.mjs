import {test} from 'node:test';import assert from 'node:assert/strict';import {validPortrait} from '../scripts/portrait-domain.mjs';
// Synthetic JPEG header only; tests structural validator, not image decoding.
function header(w,h){const b=Buffer.alloc(110);b.set([255,216,255,192,0,17,8,h>>8,h&255,w>>8,w&255,3],0);b.set([255,217],108);return b.toString('base64')}
test('validasi struktural ukuran foto yang diharapkan',()=>{assert.equal(validPortrait(header(360,450)),true);assert.equal(validPortrait(header(360,451)),false);assert.equal(validPortrait(header(6000,6000)),false)});
test('menolak payload non JPEG, terlalu besar, dan base64 tidak canonical',()=>{assert.equal(validPortrait('not an image'),false);assert.equal(validPortrait('/9j/'+'A'.repeat(150000)),false);assert.equal(validPortrait(header(360,450).replace(/=+$/,'')),false)});
