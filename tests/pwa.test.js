import test from "node:test";
import assert from "node:assert/strict";
import {readFile,readdir,stat} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";

const root=fileURLToPath(new URL("../",import.meta.url));
const readRoot=relative=>readFile(path.join(root,relative),"utf8");
const pages=["index.html","squat.html","exercise.html","planner.html","history.html","progress.html","offline.html"];

test("every app page declares the shared manifest and PWA bootstrap",async()=>{
 for(const page of pages){
  const html=await readRoot(page);
  assert.match(html,/rel=["']manifest["']/i,page+" is missing its web app manifest");
  assert.match(html,/src=["']\.\/pwa\.js["']/i,page+" is missing the shared PWA bootstrap");
  assert.match(html,/apple-mobile-web-app-capable/i,page+" is missing iOS web-app metadata");
 }
});

test("every local app-shell file exists before service-worker installation",async()=>{
 const source=await readRoot("service-worker.js");
 const block=source.match(/const APP_SHELL = \[([\s\S]*?)\];/);
 assert.ok(block,"service worker must declare an app shell");
 const entries=[...block[1].matchAll(/"([^"]+)"/g)].map(match=>match[1]);
 assert.ok(entries.includes("./offline.html"),"offline fallback must be pre-cached");
 assert.ok(entries.includes("./pwa.js"),"shared PWA module must be pre-cached");
 assert.ok(entries.includes("./assets/icon-192.png"),"192px install icon must be pre-cached");
 assert.ok(entries.includes("./assets/icon-512.png"),"512px install icon must be pre-cached");
 for(const entry of entries){
  const local=entry.replace(/^\.\//,"");
  await stat(path.resolve(root,local||"."));
 }
});

test("manifest has standalone launch settings and real icon files",async()=>{
 const manifest=JSON.parse(await readRoot("manifest.webmanifest"));
 assert.equal(manifest.display,"standalone");
 assert.equal(manifest.start_url,"./");
 assert.equal(manifest.scope,"./");
 assert.ok(manifest.icons.some(icon=>icon.sizes==="192x192"));
 assert.ok(manifest.icons.some(icon=>icon.sizes==="512x512"));
 for(const icon of manifest.icons){
  const local=icon.src.replace(/^\.\//,"");
  await stat(path.resolve(root,local));
 }
});

test("local JavaScript imports resolve to repository files",async()=>{
 const files=(await readdir(root)).filter(file=>file.endsWith(".js"));
 const importPattern=/(?:from\s*|import\s*)["'](\.\/[^"']+)["']/g;
 for(const file of files){
  const source=await readRoot(file);
  for(const match of source.matchAll(importPattern)){
   const local=match[1].split(/[?#]/)[0].replace(/^\.\//,"");
   await stat(path.resolve(root,local));
  }
 }
});

test("local HTML resources resolve and all app screens include shared styles",async()=>{
 for(const page of pages){
  const html=await readRoot(page);
  assert.match(html,/href=["']\.\/styles\.css["']/i,page+" is missing the shared stylesheet");
  const resourcePattern=/(?:src|href)=["'](\.\/[^"']+)["']/gi;
  for(const match of html.matchAll(resourcePattern)){
   const clean=match[1].split(/[?#]/)[0].replace(/^\.\//,"");
   await stat(path.resolve(root,clean||"index.html"));
  }
 }
});

test("service worker uses a dedicated offline fallback and scoped cache cleanup",async()=>{
 const source=await readRoot("service-worker.js");
 assert.match(source,/formlab-shell-v1\.0\.0/);
 assert.match(source,/cacheKeyWithoutQuery/);
 assert.match(source,/cache\.match\("\.\/offline\.html"\)/);
 assert.match(source,/key\.startsWith\(CACHE_PREFIX\)/);
 assert.doesNotMatch(source,/caches\.match\("\.\/index\.html"\)/);
});

test("all three trackers recover when the camera track ends",async()=>{
 for(const file of ["app.js","squat-app.js","exercise-app.js"]){
  const source=await readRoot(file);
  assert.match(source,/addEventListener\(["']ended["']/i,file+" must listen for camera track termination");
  assert.match(source,/camera connection ended/i,file+" must show camera recovery guidance");
 }
});
