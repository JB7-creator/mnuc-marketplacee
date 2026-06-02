const fs = require('fs');
const vm = require('vm');

const files = ['index.html','browse.html','post.html','listing.html','dashboard.html','admin.html','signup.html','login.html','events.html','deals.html'];
let failed = false;

for (const file of files) {
  const html = fs.readFileSync(file, 'utf8');
  const matches = html.matchAll(/<script type="module">([\s\S]*?)<\/script>/g);
  let index = 0;
  for (const match of matches) {
    try {
      new vm.SourceTextModule(match[1]);
      console.log(`ok - ${file} module ${index}`);
    } catch (error) {
      failed = true;
      console.error(`error - ${file} module ${index}: ${error.message}`);
    }
    index += 1;
  }
}

process.exit(failed ? 1 : 0);
