import {rolldown} from 'rolldown';
const bundle=await rolldown({input:'src/vision-worker.js',platform:'browser'});
await bundle.write({file:'public/vision-worker.js',format:'iife',minify:true});await bundle.close();
console.log('Classic vision worker bundled for MediaPipe WASM importScripts.');
