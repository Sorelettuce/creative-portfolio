import assert from 'node:assert/strict';
import { browserTest, open } from './page.mjs';
import { archive } from '../zip-fixture.mjs';

function design(tag = '') {
  const data = Buffer.alloc(512,32);
  data.write('LA:Trial\r' + tag);
  return Buffer.concat([data,Buffer.from([0,0,7, 0,0,0xf3])]);
}

browserTest('six copies use a 13 by 12 inch field with matching threads and readable phone controls', async ({page}) => {
  await page.setViewportSize({width:320,height:740});
  await open(page,'inspector.html');
  await page.selectOption('#field','330.2x304.8');
  for (let i=0; i<6; i++) await page.locator('#add-piece').press('Enter');
  assert.match(await page.innerText('#batch-check'),/overlap/);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'piece');
  await page.locator('#arrange').press('Enter');
  assert.match(await page.innerText('#batch-check'),/^Fits.*closest gap/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
  assert.ok(await page.locator('#piece-x').evaluate(e=>e.clientWidth>95));
  assert.match(await page.innerText('#order-count'),/5 changes · 30 saved/);
  await page.click('#sequence-list summary');
  await page.locator('#batch-runs li').first().waitFor();
  assert.equal(await page.locator('#batch-runs li').count(),6);
  await page.check('#whole');
  assert.match(await page.innerText('#order-count'),/35 changes · 0 saved/);
  assert.equal(await page.locator('#batch-runs li').count(),36);
  await page.selectOption('#field','100x100');
  const old = await page.inputValue('#piece-x');
  await page.click('#arrange');
  assert.match(await page.innerText('#batch-note'),/unchanged/);
  assert.equal(await page.inputValue('#piece-x'),old);
  await page.reload();
  assert.equal(await page.isVisible('#layout'),false);
});

browserTest('independent ZIP pieces keep their own colors, coordinates and turns without uploading', async ({page}) => {
  await open(page,'inspector.html');
  const requests = [];
  page.on('request',req=>requests.push(req.url()));
  const names = ['A/first.dst','B/<second>.dst'];
  const buffer = Buffer.from(archive(names.map(name=>({name,data:design()}))));
  await page.locator('#design-file').setInputFiles({name:'pair.zip',mimeType:'application/zip',buffer});
  await page.getByRole('heading',{name:'first.dst'}).waitFor();
  await page.fill('#thread','#aabbcc');
  await page.click('#add-piece');
  await page.fill('#piece-x','-8');
  await page.click('#piece-turn');
  await page.selectOption('#member','1');
  await page.getByRole('heading',{name:'<second>.dst'}).waitFor();
  await page.click('#add-piece');
  await page.click('#close-archive');
  assert.deepEqual(await page.locator('#piece option').allTextContents(),['1 · first.dst','2 · <second>.dst']);
  assert.match(await page.innerText('#piece-size'),/8.1 × 0 mm · 0°/);
  await page.fill('#piece-x','9');
  await page.selectOption('#piece','1');
  assert.equal(await page.inputValue('#piece-x'),'-8');
  assert.match(await page.innerText('#piece-size'),/0 × 8.1 mm · 90°/);
  await page.click('#sequence-list summary');
  await page.locator('#batch-runs li').first().waitFor();
  assert.match(await page.innerText('#batch-runs'),/#aabbcc.*piece 1.*unknown thread.*piece 2/is);
  await page.click('#remove-piece');
  assert.equal(await page.inputValue('#piece-x'),'9');
  await page.click('#remove-piece');
  assert.equal(await page.isVisible('#layout'),false);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'add-piece');
  assert.deepEqual(requests,[]);
});

browserTest('invalid inputs suppress stale fit verdicts, and the eight-piece limit recovers on removal', async ({page}) => {
  await open(page,'inspector.html');
  await page.click('#add-piece');
  await page.fill('#piece-x','11');
  assert.match(await page.innerText('#batch-check'),/touches/);
  await page.fill('#piece-x','12');
  assert.match(await page.innerText('#batch-check'),/1 mm outside/);
  await page.fill('#piece-gap','-1');
  assert.equal(await page.isDisabled('#arrange'),true);
  assert.doesNotMatch(await page.innerText('#batch-check'),/Fits|outside/);
  await page.fill('#piece-gap','0');
  await page.selectOption('#field','custom');
  await page.fill('#height','');
  assert.match(await page.innerText('#batch-check'),/Correct the custom/);
  assert.equal(await page.isDisabled('#add-piece'),true);
  await page.fill('#height','400');
  for (let i=1; i<8; i++) await page.click('#add-piece');
  assert.equal(await page.isDisabled('#add-piece'),true);
  await page.click('#remove-piece');
  assert.equal(await page.isDisabled('#add-piece'),false);
});
