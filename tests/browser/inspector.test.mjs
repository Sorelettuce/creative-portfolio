import assert from 'node:assert/strict';
import { browserTest, open } from './page.mjs';

function testFile(name = 'first.dst') {
  const header = Buffer.alloc(512,32);
  header.write('LA:Trial\r');
  const commands = [0,0,0x87, 1,0,3, 0,0,0xc3, 0,0,0x83, 0x80,0,3, 0,0,0xf3];
  return {name, mimeType:'application/octet-stream', buffer:Buffer.concat([header,Buffer.from(commands)])};
}

browserTest('load and step over a DST with no network request or fabricated trim count', async ({page}) => {
  await open(page,'inspector.html');
  const requests = [];
  page.on('request', req => requests.push(req.url()));
  const file = page.locator('#design-file');
  await file.setInputFiles(testFile());
  await page.getByRole('heading',{name:'first.dst'}).waitFor();
  assert.equal(await page.innerText('#stitches'),'2');
  assert.equal(await page.innerText('#changes'),'1');
  assert.equal(await page.innerText('#trims'),'—');
  assert.equal(await page.innerText('#jumps'),'2');
  assert.equal(await page.innerText('#dimensions'),'0.1 × 0.1 mm');
  await page.click('#previous');
  assert.equal(await page.innerText('#needle-count'),'1 / 2 stitches');
  await page.click('#previous');
  assert.match(await page.innerText('#command'),/color · pass 2/);
  await page.locator('#thread').fill('#3300ff');
  await page.getByRole('button',{name:'Go to pass 1'}).click();
  assert.equal(await page.inputValue('#position'),'0');
  await page.getByRole('button',{name:'Go to pass 2'}).click();
  assert.equal(await page.inputValue('#thread'),'#3300ff');
  await page.click('#reset-colors');
  assert.notEqual(await page.inputValue('#thread'),'#3300ff');
  await file.setInputFiles({...testFile('broken.dst'), buffer:Buffer.alloc(9)});
  await page.getByText(/Could not open broken/).waitFor();
  assert.equal(await page.innerText('#design-name'),'first.dst');
  await page.click('#demo');
  await page.getByRole('heading',{name:'Ridgeline'}).waitFor();
  assert.deepEqual(requests,[]);
});

browserTest('the player pauses on a seek, recomputes the field and fits a phone screen', async ({page}) => {
  await page.setViewportSize({width:360,height:790});
  await open(page,'inspector.html');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),360);
  await page.click('#play');
  await page.waitForFunction(()=>+document.getElementById('position').value > 10 && document.getElementById('play').textContent === 'Pause');
  await page.locator('#position').press('Home');
  assert.match(await page.innerText('#needle-count'),/^0 \//);
  assert.equal(await page.innerText('#play'),'Play');
  await page.click('#next');
  assert.match(await page.innerText('#command'),/jump/);
  await page.locator('#position').press('End');
  assert.equal(await page.innerText('#play'),'Replay');
  await page.selectOption('#field','custom');
  await page.fill('#width','70');
  assert.match(await page.innerText('#verdict'),/4.0 mm outside/);
  await page.fill('#width','');
  assert.match(await page.innerText('#verdict'),/Enter/);
  await page.fill('#width','78');
  assert.match(await page.innerText('#verdict'),/Touches/);
  await page.fill('#width','100');
  assert.match(await page.innerText('#verdict'),/11.0 mm minimum/);
  await page.click('#rotate');
  await page.click('#cloth');
  assert.equal(await page.getAttribute('#cloth','aria-pressed'),'true');
});

browserTest('late reads cannot replace a newer design and filenames render as text', async ({page}) => {
  await open(page,'inspector.html');
  await page.evaluate(() => {
    const original = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = function() {
      if (this.name !== 'slow.dst') return original.call(this);
      return new Promise(resolve => { window.release = () => resolve(original.call(this)); });
    };
  });
  await page.locator('#design-file').setInputFiles(testFile('slow.dst'));
  await page.waitForFunction(() => !!window.release);
  const name = 'second & final.dst';
  await page.locator('#design-file').setInputFiles(testFile(name));
  await page.getByRole('heading',{name}).waitFor();
  await page.evaluate(() => window.release());
  await page.locator('#align').uncheck();
  assert.equal(await page.innerText('#design-name'),name);
  assert.match(await page.innerText('#verdict'),/41.8 mm/);
});

browserTest('the inspector is reachable from the portfolio and both embroidery studies', async ({page}) => {
  for (const file of ['index.html','lab.html','stitch.html']) {
    await open(page,file);
    assert.equal(await page.locator('a[href="inspector.html"]').count(),1);
  }
});

browserTest('a mixed ZIP offers only design files and retains the last playable path on error', async ({page}) => {
  const {archive} = await import('../zip-fixture.mjs');
  const buffer = Buffer.from(archive([
    {name:'sample.pdf'}, {name:'A/main.dst',data:testFile().buffer,deflate:true},
    {name:'B/bad.pes',data:'invalid'}, {name:'B/dieline.dst',data:testFile().buffer},
  ]));
  await open(page,'inspector.html');
  await page.locator('#design-file').setInputFiles({name:'shop.zip',mimeType:'application/zip',buffer});
  await page.getByRole('heading',{name:'main.dst'}).waitFor();
  assert.deepEqual(await page.locator('#member option').allTextContents(),['A/main.dst','B/bad.pes','B/dieline.dst']);
  await page.selectOption('#member','1');
  await page.getByText(/Could not open B\/bad/).waitFor();
  assert.equal(await page.innerText('#design-name'),'main.dst');
  assert.equal(await page.inputValue('#member'),'0');
  await page.selectOption('#member','2');
  await page.getByRole('heading',{name:'dieline.dst'}).waitFor();
  await page.click('#close-archive');
  assert.equal(await page.locator('#member option').count(),0);
  assert.equal(await page.innerText('#design-name'),'dieline.dst');
});

browserTest('review hints change with stabilizer and seek to real commands without recounting jumps', async ({page}) => {
  await open(page,'inspector.html');
  await page.locator('#design-file').setInputFiles(testFile());
  await page.getByRole('heading',{name:'first.dst'}).waitFor();
  assert.match(await page.innerText('#jump-count'),/^1$/);
  assert.match(await page.innerText('#short-count'),/^0$/);
  await page.selectOption('#backing','cutaway');
  assert.equal(await page.innerText('#jump-count'),'0');
  assert.equal(await page.isDisabled('#jump-view'),true);
  await page.selectOption('#fabric','knit');
  assert.equal(await page.innerText('#jump-count'),'1');
  await page.click('#jump-view');
  assert.equal(await page.inputValue('#position'),'1');
  assert.equal(await page.isChecked('#show-jumps'),true);
  assert.match(await page.innerText('#finding'),/8.1 mm/);
  assert.equal(await page.isVisible('#loupe'),true);
  assert.equal(await page.getAttribute('#loupe','aria-label'),'12 mm detail around the selected command');
  assert.equal(await page.innerText('#needle-count'),'0 / 2 stitches');
  await page.click('#next');
  assert.equal(await page.isVisible('#finding'),false);
  assert.equal(await page.isVisible('#loupe'),false);
  await page.click('#demo');
  assert.equal(await page.isVisible('#finding'),false);
  assert.equal(await page.locator('#fabric').inputValue(),'knit');
});

browserTest('centering preserves half-tenths in clearance and overflow reports', async ({page}) => {
  await open(page,'inspector.html');
  await page.selectOption('#field','custom');
  for (const [width,expected] of [['78.5','0.25 mm minimum'],['77.5','0.25 mm outside'],['78.4','0.2 mm minimum']]) {
    await page.fill('#width',width);
    assert.ok((await page.innerText('#verdict')).startsWith(expected), await page.innerText('#verdict'));
    assert.ok((await page.getAttribute('#path','aria-label')).includes(expected));
  }
});

browserTest('long import errors wrap on a phone without hiding the filename or previous design', async ({page}) => {
  await page.setViewportSize({width:320,height:700});
  await open(page,'inspector.html');
  const name = 'Broken'.repeat(30) + '.dst';
  await page.locator('#design-file').setInputFiles({...testFile(name), buffer:Buffer.alloc(4)});
  await page.getByText(/Could not open/).waitFor();
  assert.ok((await page.innerText('#import-note')).includes(name));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),320);
  assert.equal(await page.innerText('#design-name'),'Ridgeline');
  await page.locator('#design-file').setInputFiles(testFile('valid.dst'));
  await page.getByRole('heading',{name:'valid.dst'}).waitFor();
  assert.equal(await page.innerText('#import-note'),'');
});

browserTest('closing a ZIP discards its pending entry but keeps a newer independent import', async ({page}) => {
  const {archive} = await import('../zip-fixture.mjs');
  const buffer = Buffer.from(archive(['first.dst','second.dst'].map(name=>({name,data:testFile().buffer}))));
  await open(page,'inspector.html');
  const file = page.locator('#design-file');
  const zip = {name:'two.zip',mimeType:'application/zip',buffer};
  await page.evaluate(() => {
    const original = StitchArchive.list;
    window.StitchArchive = { ...StitchArchive, list(bytes) {
      const entries = original(bytes);
      const read = entries[1].read;
      entries[1].read = () => new Promise(resolve => { window.finishEntry = async () => resolve(await read()); });
      return entries;
    }};
    const read = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = function() {
      if (this.name !== 'next.dst') return read.call(this);
      return new Promise(resolve => { window.finishFile = async () => resolve(await read.call(this)); });
    };
  });
  await file.setInputFiles(zip);
  await page.getByRole('heading',{name:'first.dst'}).waitFor();
  await page.selectOption('#member','1');
  await page.click('#close-archive');
  await page.evaluate(() => window.finishEntry());
  assert.equal(await page.innerText('#design-name'),'first.dst');

  await file.setInputFiles(zip);
  await page.locator('#member').waitFor();
  await file.setInputFiles(testFile('next.dst'));
  await page.waitForFunction(() => !!window.finishFile);
  await page.click('#close-archive');
  await page.evaluate(() => window.finishFile());
  assert.equal(await page.innerText('#design-name'),'next.dst');
  assert.equal(await page.isVisible('#archive'),false);
});

browserTest('a premature end or oversized file preserves the last good path and edit', async ({page}) => {
  await open(page,'inspector.html');
  const picker = page.locator('#design-file');
  await picker.setInputFiles(testFile());
  await page.getByRole('heading',{name:'first.dst'}).waitFor();
  await page.fill('#thread','#ff3344');
  const clipped = testFile('clipped.dst');
  clipped.buffer.set([0,0,0xf3],518);
  await picker.setInputFiles(clipped);
  await page.getByText(/Unexpected DST data after/).waitFor();
  await page.evaluate(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([new Uint8Array(StitchReader.MAX_BYTES + 1)],'huge.pes'));
    document.dispatchEvent(new DragEvent('drop',{dataTransfer:transfer}));
  });
  await page.getByText(/8 MiB/).first().waitFor();
  assert.match(await page.innerText('#import-note'),/huge.pes.*8 MiB/);
  assert.equal(await page.innerText('#design-name'),'first.dst');
  assert.equal(await page.inputValue('#thread'),'#ff3344');
  assert.equal(await page.innerText('#stitches'),'2');
});

browserTest('patch limits update the review and command links without resetting playback', async ({page}) => {
  await open(page,'inspector.html');
  const file = testFile('limits.dst');
  const path = [1,0,3, 1,0,7, 0,0,135, 0,0,135, 0,0,243];
  file.buffer = Buffer.concat([file.buffer.subarray(0,512),Buffer.from(path)]);
  await page.locator('#design-file').setInputFiles(file);
  await page.getByRole('heading',{name:'limits.dst'}).waitFor();
  await page.selectOption('#profile','patch');
  assert.match(await page.innerText('#short-limit'),/Under 1 mm/);
  assert.match(await page.innerText('#jump-limit'),/More than 12 mm/);
  await page.click('#jump-view');
  assert.match(await page.innerText('#location'),/16.2 mm/);
  await page.selectOption('#fabric','knit');
  assert.equal(await page.inputValue('#position'),'4');
  assert.match(await page.innerText('#dense-limit'),/14\+/);
  assert.match(await page.innerText('#jump-limit'),/12 mm/);
  await page.selectOption('#profile','material');
  assert.match(await page.innerText('#jump-limit'),/6 mm/);
});

browserTest('pass numbers stay readable on edited bright, dark and midtone threads', async ({page}) => {
  await open(page,'inspector.html');
  const active = page.locator('#spools [aria-pressed="true"]');
  for (const hex of ['#00ff00','#ff0000','#808080','#757575','#000000','#ffffff','#0000ff']) {
    await page.fill('#thread',hex);
    const contrast = await active.evaluate(button => {
      function luminance(rgb) {
        const [r,g,b] = rgb.match(/\d+/g).map(value => {
          const channel = Number(value)/255;
          return channel <= 0.04045 ? channel/12.92 : ((channel+0.055)/1.055)**2.4;
        });
        return 0.2126*r + 0.7152*g + 0.0722*b;
      }
      const style = getComputedStyle(button);
      const bg = luminance(style.backgroundColor), fg = luminance(style.color);
      return (Math.max(bg,fg)+0.05)/(Math.min(bg,fg)+0.05);
    });
    assert.ok(contrast >= 4.5, hex + ' produced a contrast ratio of ' + contrast);
  }
});
