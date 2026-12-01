// Prepare hairstyle 71 and a warm-white fairy light garland from the reviewed sheet.
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const source=path.join(root,'scripts/december-products/sheet.png');
function magick(args){const r=spawnSync('magick',args,{encoding:'utf8'});if(r.error)throw r.error;if(r.status)throw Error(r.stderr);return r.stdout.trim();}
if(magick(['identify','-format','%w %h',source])!=='1774 887')throw Error('Unexpected source dimensions.');
const temp=mkdtempSync(path.join(os.tmpdir(),'december-products-'));
try{
 const items=[
  {crop:'870x887+0+0',size:'240x',x:180,y:128,folder:'haircuts',slug:'waves-black-71',name:'71 · Чёрные волны с прямой чёлкой',price:0,order:615},
  {crop:'904x887+870+0',size:'540x620',folder:'additional',slug:'fairy-lights',name:'Гирлянда',price:100},
 ];
 for(const item of items){
  const sprite=path.join(temp,item.slug+'.png'),out=path.join(temp,item.slug+'.webp');
  magick([source,'-crop',item.crop,'+repage','-channel','A','-fx','u<0.15?0:u','+channel','-trim','+repage','-filter','Lanczos','-resize',item.size,sprite]);
  const [w,h]=magick(['identify','-format','%w %h',sprite]).split(' ').map(Number);
  const x=item.x??Math.round((600-w)/2),y=item.y??Math.round((720-h)/2);
  magick([sprite,'-background','none','-gravity','northwest','-splice',`${x}x${y}`,'-extent','600x720','-strip','-define','webp:lossless=true',out]);
  const raster=readFileSync(out),version=createHash('sha256').update(raster).digest('hex').slice(0,12);
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="720" viewBox="0 0 600 720" data-asset-version="${version}" data-preview-box="${x-6} ${y-6} ${w+12} ${h+12}"${item.order?` data-catalog-order="${item.order}"`:''}><title>${item.name}</title><image width="600" height="720" href="data:image/webp;base64,${raster.toString('base64')}"/></svg>\n`;
  writeFileSync(path.join(root,item.folder,`${item.slug}__${item.price}__${item.name}.svg`),svg);
  console.log(`${item.name}: ${w} × ${h}, x=${x}, y=${y}, ${item.price} ₽`);
 }
}finally{rmSync(temp,{recursive:true,force:true});}
