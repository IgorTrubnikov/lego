// node scripts/prepare-children-assets.mjs <folder with nine transparent source PNGs>
import {chromium} from 'playwright';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const source=process.argv[2];
if(!source)throw Error('Specify the directory containing stroller-*.png, infant.png and infant-*.png');
const products=[
 ['stroller-black','Чёрная коляска'],['stroller-blue','Голубая коляска'],
 ['stroller-lilac','Фиолетовая коляска'],['stroller-pink','Розовая коляска'],
 ['infant-brown','Малыш в коричневом'],['infant-pink','Малыш в розовом'],
 ['infant-blue','Малыш в голубом'],['infant','Малыш в белом'],
 ['infant-yellow','Младенец в жёлтом конверте']
];
const strollerPose='translate(168 432) scale(.22)';
const seatDir=path.join(root,'assets/children');
mkdirSync(seatDir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
try{
 const page=await browser.newPage();
 for(const [slug,name] of products){
  const stroller=slug.startsWith('stroller-'),yellow=slug==='infant-yellow';
  const [w,h]=stroller?[1200,1280]:yellow?[1098,1432]:[1171,1343];
  const png=readFileSync(path.join(source,slug+'.png')).toString('base64');
  const data=await page.evaluate(async({w,h,png})=>{
   const img=new Image();img.src='data:image/png;base64,'+png;await img.decode();
   if(img.width!==w||img.height!==h)throw Error('Unexpected source size for this pose');
   const canvas=document.createElement('canvas');canvas.width=Math.round(w*.6);canvas.height=Math.round(h*.6);
   const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,canvas.width,canvas.height);
   return canvas.toDataURL('image/webp',.98);
  },{w,h,png});
  const image=`<image id="baby" width="${w}" height="${h}" href="${data}"/>`;
  const pose=stroller?strollerPose:yellow?'translate(219 498) scale(.15)':'translate(204 494) scale(.16)';
  const box=stroller?'180 440 240 262':'225 500 150 202';
  // Clip the transparent outer padding of the source PNG to the slot in the catalog.
  const [x,y,width,height]=box.split(' ').map(Number);
  const frame=`<clipPath id="frame"><rect x="${x+1}" y="${y+1}" width="${width-2}" height="${height-2}"/></clipPath>`;
  const svg=content=>{
   const hash=createHash('sha256').update(content).digest('hex').slice(0,12);
   return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="720" viewBox="0 0 600 720" data-render-style="glossy-plastic" data-asset-version="${hash}" data-preview-box="${box}"><title>${name}</title>${content}</svg>\n`;
  };
  const price=stroller||yellow?100:250;
  writeFileSync(path.join(root,'children',`catalog-${slug}__${price}__${name}.svg`),svg(`${frame}<g clip-path="url(#frame)"><g transform="${pose}">${image}</g></g>`));
  if(stroller||yellow)continue;
  // In the shared 1200 × 1280 stroller coordinates, hide the feet behind the front and side rails.
  const seat=`<g transform="${strollerPose}">
   <clipPath id="seat"><path d="M200 200H850V500L740 641L528 779 200 690Z"/></clipPath>
   <g clip-path="url(#seat)"><g transform="matrix(.58 .068 -.166 .555 311 146)">${image}
    <clipPath id="legs"><path d="M300 893L648 962V1200H300Z"/></clipPath>
    <g clip-path="url(#legs)"><use href="#baby" x="-16" y="-97"/></g></g></g></g>`;
  writeFileSync(path.join(seatDir,slug+'.svg'),svg(seat));
 }
}finally{await browser.close()}
