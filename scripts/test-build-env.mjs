import {test} from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {mkdtempSync,mkdirSync} from 'node:fs';import {resolve,dirname} from 'node:path';import {fileURLToPath} from 'node:url';
const project=resolve(dirname(fileURLToPath(import.meta.url)),'..');const work=resolve(project,'../../work');mkdirSync(work,{recursive:true});const cwd=mkdtempSync(resolve(work,'build-env-'));const script=resolve(project,'scripts/check-build-env.mjs');
function check(url,key){return spawnSync(process.execPath,[script],{cwd,env:{...process.env,VITE_SUPABASE_URL:url,VITE_SUPABASE_ANON_KEY:key},encoding:'utf8'})}
test('Build impide desplegar sin configuración',()=>{const r=check('','');assert.notEqual(r.status,0);assert.match(r.stderr,/Configura VITE_SUPABASE_URL/)});
test('Build rechaza secretos de servidor',()=>{const r=check('https://test.supabase.co','sb_secret_TEST_ONLY_NOT_A_REAL_KEY');assert.notEqual(r.status,0);assert.match(r.stderr,/No se permiten secretos/)});
test('Build acepta clave pública',()=>assert.equal(check('https://test.supabase.co','sb_publishable_TEST_ONLY_NOT_A_REAL_KEY').status,0));
