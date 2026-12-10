'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { getCurrentResults } = require('../voice-control');
function item(text, options = {}) {
  return {innerText:text, classList:{contains: x => x === 'empty' && !!options.empty}, getClientRects: () => options.invisible ? [] : [1], closest: () => options.hidden ? {} : null, contains: child => (options.children || []).includes(child)};
}
test('read only visible current results and avoid duplicate nested results', () => {
  const child = item('child'), parent = item('parent and child',{children:[child]});
  const list = [parent, child, item('hidden',{hidden:true}), item('offscreen',{invisible:true}), item('placeholder',{empty:true})];
  assert.equal(getCurrentResults({querySelectorAll:() => list}), 'parent and child');
  assert.equal(getCurrentResults(null), '');
});
