const tests = [
  ['listing renderer', require('./listing-renderer.test.js').run],
  ['populate preview', require('./populate-preview.test.js').run]
];

(async () => {
  for (const [name, run] of tests) {
    await run();
    console.log(`ok - ${name}`);
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
