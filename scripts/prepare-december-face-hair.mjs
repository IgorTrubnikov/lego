// Add the supplied glasses/red-lip face and golden swept-up hairstyle.
import {chromium} from '@playwright/test';
import {readFile,writeFile,readdir,mkdtemp,rm} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),source=path.join(root,'scripts/december-face-hair/sheet.png');
function magick(args){const r=spawnSync('magick',args,{encoding:'utf8'});if(r.error)throw r.error;if(r.status)throw Error(r.stderr);return r.stdout.trim();}
const temp=await mkdtemp(path.join(os.tmpdir(),'december-face-hair-'));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
try{
 const page=await browser.newPage();
 const referenceName=(await readdir(path.join(root,'faces'))).find(name=>name.startsWith('catalog-58__'));
 const reference=(await readFile(path.join(root,'faces',referenceName))).toString('base64');
 const blank=(await readFile(path.join(root,'scripts/additional-faces/blank-reference.png'))).toString('base64');
 const sheet=(await readFile(source)).toString('base64');
 const raster=await page.evaluate(async({sheet,reference,blank})=>{
  const load=async src=>{const i=new Image();i.src=src;await i.decode();return i;};
  const [image,ref,blankImage]=await Promise.all([load('data:image/png;base64,'+sheet),load('data:image/svg+xml;base64,'+reference),load('data:image/png;base64,'+blank)]);
  const make=()=>{const c=document.createElement('canvas');c.width=600;c.height=720;return c.getContext('2d');};
  const original=make();original.drawImage(image,114,208,620,536,224,195,152,112);
  const printed=original.getImageData(0,0,600,720).data;
  const base=make();base.drawImage(ref,0,0);const skin=base.getImageData(0,0,600,720);
  const clean=make();clean.drawImage(blankImage,429,368,287,215,224,195,152,112);const pixels=clean.getImageData(0,0,600,720).data;
  for(let y=216;y<295;y++)for(let x=252;x<349;x++){
   const i=(y*600+x)*4,l=(y*600+251)*4,r=(y*600+349)*4,t=(x-251)/98;
   const feather=Math.min(1,(x-251)/8,(349-x)/8,(y-215)/5,(295-y)/5);
   for(let c=0;c<3;c++){
    const value=pixels[i+c]+(skin.data[l+c]-pixels[l+c])*(1-t)+(skin.data[r+c]-pixels[r+c])*t;
    skin.data[i+c]=Math.round(skin.data[i+c]*(1-feather)+Math.max(0,Math.min(255,value))*feather);
   }
  }
  // Transfer only the ink and eye highlights; retain catalog skin and alpha.
  for(let y=216;y<295;y++)for(let x=232;x<368;x++){
   const i=(y*600+x)*4,[r,g,b,a]=printed.slice(i,i+4);
   if(a<240)continue;
   const ink=Math.max(r,g,b)<150||(r>g+60&&r>b+30&&g<150);
   const eyeWhite=y>=236&&y<=260&&r>225&&g>225&&b>225;
   if(ink||eyeWhite)for(let c=0;c<3;c++)skin.data[i+c]=printed[i+c];
  }
  base.putImageData(skin,0,0);return base.canvas.toDataURL('image/png').split(',')[1];
 },{sheet,reference,blank});
 const faceName='75 · Очки и красные губы',faceVersion=createHash('sha256').update(Buffer.from(raster,'base64')).digest('hex').slice(0,12);
 await writeFile(path.join(root,`faces/additional-75__0__${faceName}.svg`),`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="720" viewBox="0 0 600 720" data-preview-box="218 167 164 159" data-asset-version="${faceVersion}"><title>${faceName}</title><image width="600" height="720" href="data:image/png;base64,${raster}"/></svg>\n`);
 const out=path.join(temp,'hair.webp'),width=192,x=204,y=121;
 const sprite=path.join(temp,'hair.png');
 magick([source,'-crop','887x887+887+0','+repage','-channel','A','-fx','u<0.15?0:u','+channel','-trim','+repage','-filter','Lanczos','-resize',width+'x',sprite]);
 const height=Number(magick(['identify','-format','%h',sprite]));
 magick([sprite,'-background','none','-gravity','northwest','-splice',`${x}x${y}`,'-extent','600x720','-strip','-define','webp:lossless=true',out]);
 const hair=await readFile(out),version=createHash('sha256').update(hair).digest('hex').slice(0,12),label='22 · Золотистая с объёмным зачёсом';
 await writeFile(path.join(root,`haircuts/quiff-gold-22__0__${label}.svg`),`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="720" viewBox="0 0 600 720" data-catalog-order="215" data-preview-box="${x-6} ${y-6} ${width+12} ${height+12}" data-asset-version="${version}"><title>${label}</title><image width="600" height="720" href="data:image/webp;base64,${hair.toString('base64')}"/></svg>\n`);
 console.log('Added face 75 and hairstyle 22; existing IDs and URLs preserved.');
}finally{await browser.close();await rm(temp,{recursive:true,force:true});}
