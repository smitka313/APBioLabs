/* Exercise the real classifier against small Git histories; no network/browser needed. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const classifier = path.resolve(__dirname, '../tools/classify-ci-risk.js');
function classify(files, mode) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'aplab-ci-routing-'));
  const git = args => execFileSync('git', args, { cwd: directory, encoding: 'utf8', stdio: ['ignore','pipe','pipe'] }).trim();
  try {
    git(['init', '-q']);
    git(['-c','user.name=CI Test','-c','user.email=ci-test@example.invalid','commit','--allow-empty','-qm','Base']);
    const base = git(['rev-parse','HEAD']);
    for (const [name, content] of Object.entries(files)) {
      const file = path.join(directory,name); fs.mkdirSync(path.dirname(file),{recursive:true}); fs.writeFileSync(file,content);
    }
    git(['add','.']);
    git(['-c','user.name=CI Test','-c','user.email=ci-test@example.invalid','commit','--allow-empty','-qm','Fixture']);
    if (mode === 'rename') { git(['mv','openscied-dashboard.js','unrelated.js']); git(['-c','user.name=CI Test','-c','user.email=ci-test@example.invalid','commit','-qm','Rename']); }
    const outputFile = path.join(directory,'outputs');
    execFileSync(process.execPath,[classifier,base,'HEAD'],{cwd:directory,env:{...process.env,GITHUB_OUTPUT:outputFile},encoding:'utf8'});
    return fs.readFileSync(outputFile,'utf8').trim();
  } finally { fs.rmSync(directory,{recursive:true,force:true}); }
}
test('OpenSciEd-only gameplay, dashboard, and regression changes select focused checks', () => {
  for (const file of ['openscied-b3-cell-cycle.js','openscied-dashboard.html','cell-cycle-scene.css','growth-cell-types.js','tests/t78-cell-cycle-audit.js']) {
    assert.equal(classify({[file]:'fixture'}),'level=openscied',file);
  }
  assert.equal(classify({'openscied-dashboard.js':'fixture','docs/notes.md':'notes'}),'level=openscied');
});
test('shared code, CI/dependency changes, and unknown files retain broad checks', () => {
  for (const file of ['lab.js','tests/_h.js','package-lock.json','.github/workflows/tests.yml','unrecognized.js']) {
    assert.equal(classify({'openscied-dashboard.js':'fixture',[file]:'fixture'}),'level=full',file);
  }
  assert.notEqual(classify({'openscied-dashboard.js':'fixture','style.css':'body{}'}),'level=openscied');
});
test('documentation stays quick and renames cannot bypass broad checks', () => {
  assert.equal(classify({'README.md':'notes'}),'level=quick');
  assert.equal(classify({'openscied-dashboard.js':'fixture'},'rename'),'level=full');
  assert.equal(classify({}),'level=full');
});
test('new tests that open only OpenSciEd pages select focused checks; tests touching labs stay broad', () => {
  const osTest = "const p = await T.open(ctx, 'openscied-b3-cell-cycle.html', 'cell-game', url);";
  assert.equal(classify({'openscied-b3-cell-cycle.js':'fixture','tests/t99-new-game-check.js':osTest}),'level=openscied');
  assert.equal(classify({'openscied-b3-cell-cycle.js':'fixture','tests/t99-mixed.js':osTest+"\nawait T.open(ctx,'lab05.html');"}),'level=full');
  assert.equal(classify({'tests/t99-lab-only.js':"await T.open(ctx,'lab05.html');"}),'level=full');
});

// Two-commit fixtures: a file that already exists on the base is changed, which the single-commit helper cannot do.
function classifyChange(before, after, extra = {}) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'aplab-ci-change-'));
  const git = args => execFileSync('git', args, { cwd: directory, encoding: 'utf8', stdio: ['ignore','pipe','pipe'] }).trim();
  const commit = msg => git(['-c','user.name=CI Test','-c','user.email=ci-test@example.invalid','commit','--allow-empty','-qm',msg]);
  try {
    git(['init', '-q']);
    fs.writeFileSync(path.join(directory, 'index.html'), before);
    git(['add','.']); commit('Base');
    const base = git(['rev-parse','HEAD']);
    fs.writeFileSync(path.join(directory, 'index.html'), after);
    for (const [name, content] of Object.entries(extra)) {
      const file = path.join(directory, name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, content);
    }
    git(['add','.']); commit('Change');
    const outputFile = path.join(directory, 'outputs');
    execFileSync(process.execPath, [classifier, base, 'HEAD'], { cwd: directory, env: { ...process.env, GITHUB_OUTPUT: outputFile }, encoding: 'utf8' });
    return fs.readFileSync(outputFile, 'utf8').trim();
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
}
const HOME = '<!doctype html>\n<html><body>\n<main>\n<p>Choose your course.</p>\n</main>\n</body></html>\n';
test('images and video files are quick: they carry no code', () => {
  assert.equal(classify({'assets/showcase-lab-overview.webp':'fixture'}), 'level=quick');
  assert.equal(classify({'assets/tour-lab09.mp4':'fixture'}), 'level=quick');
  assert.equal(classify({'assets/diagram.svg':'<svg onload="x()"/>'}), 'level=full');
});
test('homepage text and markup changes are quick or ui, not full', () => {
  assert.equal(classifyChange(HOME, HOME.replace('Choose your course.', 'Choose your course today.')), 'level=quick');
  assert.equal(classifyChange(HOME, HOME.replace('<p>Choose', '<section class="bench-why"><figure><img src="assets/a.webp" width="1100" height="512" alt="A lab">\n<figcaption>Caption</figcaption></figure></section>\n<p>Choose')), 'level=quick');
  assert.equal(classifyChange(HOME, HOME.replace('<p>Choose', '<div class="bench-shot" style="--ratio:1100 / 512">\n<video controls poster="assets/p.webp"><source src="assets/t.mp4" type="video/mp4"></video>\n</div>\n<p>Choose')), 'level=ui');
});
test('homepage changes that touch scripts, handlers, inline styles or other embeds stay full', () => {
  assert.equal(classifyChange(HOME, HOME.replace('<p>Choose', '<script>alert(1)</script>\n<p>Choose')), 'level=full');
  assert.equal(classifyChange(HOME, HOME.replace('<p>Choose', '<p onclick="x()">Choose')), 'level=full');
  assert.equal(classifyChange(HOME, HOME.replace('<p>Choose', '<div style="color:red">Choose')), 'level=full');
  assert.equal(classifyChange(HOME, HOME.replace('<p>Choose', '<iframe src="https://example.com"></iframe>\n<p>Choose')), 'level=full');
  assert.equal(classifyChange(HOME, HOME.replace('<p>Choose', '<p data-x=1>Choose')), 'level=quick');
  assert.equal(classifyChange(HOME, HOME.replace('<p>Choose', '<video controls\n  style="position:fixed">\n</video>\n<p>Choose')), 'level=full');
});
test('the homepage stylesheet gets the UI lane; shared stylesheets keep the standard lane', () => {
  assert.equal(classify({'bench-welcome.css':'.bench-why{padding:1rem}'}), 'level=ui');
  assert.equal(classify({'bench-brand.css':'.x{}'}), 'level=standard');
});
