// Parse TS/TSX with the real TypeScript compiler. This is NOT a full typecheck.
const ts = require('typescript');
const fs = require('node:fs');
const path = require('node:path');
function walk(dir) { return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=> e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]); }
const files = [...walk('src'),...walk('tests'), 'vite.config.ts','vitest.config.ts','playwright.config.ts'].filter(f=>/\.tsx?$/.test(f));
let count=0;
for(const file of files) {
  const source = fs.readFileSync(file,'utf8');
  const result=ts.transpileModule(source,{fileName:file,reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX,isolatedModules:true,verbatimModuleSyntax:true}});
  for (const diagnostic of result.diagnostics || []) { if(diagnostic.category===ts.DiagnosticCategory.Error){console.error(`${file}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText,'\n')}`);count++;} }
  const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true);
  for (const statement of ast.statements) if(ts.isImportDeclaration(statement)&&ts.isStringLiteral(statement.moduleSpecifier)) {
    const spec=statement.moduleSpecifier.text;
    if(spec.startsWith('.')||spec.startsWith('@/')) {
      const target=spec.startsWith('@/')?path.join('src',spec.slice(2)):path.resolve(path.dirname(file),spec);
      if(!['','.ts','.tsx','.css','/index.ts','/index.tsx'].some(ext=>fs.existsSync(target+ext))){console.error(`${file}: missing local import ${spec}`);count++;}
    }
  }
}
if(count) process.exitCode=1;
else console.log(`Syntax + local import check passed for ${files.length} TypeScript files (not full typecheck).`);
