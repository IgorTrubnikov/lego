// Package the three supplied dog designs, isolated on a transparent sprite sheet.
import {chromium} from '@playwright/test';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url);
const source=await readFile(new URL('scripts/december-dogs/sheet.png',root));
const dogs=[
 {slug:'photo-puppy-10',name:'Чихуахуа белый',order:310,maxWidth:135,maxHeight:175,center:515,bottom:683},
 {slug:'photo-puppy-11',name:'Щенок золотистый',order:311,maxWidth:135,maxHeight:175,center:515,bottom:683},
 {slug:'photo-dog-12',name:'Собака коричневая',order:412,maxWidth:180,maxHeight:245,center:505,bottom:695},
];
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
try{
 const page=await browser.newPage();
 const sprites=await page.evaluate(async({source,dogs})=>{
  const image=new Image();image.src='data:image/png;base64,'+source;await image.decode();
  return dogs.map((dog,index)=>{
   const c=document.createElement('canvas');c.width=image.width/3;c.height=image.height;
   const ctx=c.getContext('2d');ctx.drawImage(image,-index*c.width,0);
   const pixels=ctx.getImageData(0,0,c.width,c.height),data=pixels.data;
   // Keep the main connected silhouette; discard detached background specks.
   const seen=new Uint8Array(c.width*c.height);let largest=[];
   for(let start=0;start<seen.length;start++){
    if(seen[start]||data[start*4+3]<32)continue;
    const component=[start];seen[start]=1;
    for(let i=0;i<component.length;i++){
     const p=component[i],x=p%c.width,y=Math.floor(p/c.width);
     for(const n of [x>0?p-1:-1,x+1<c.width?p+1:-1,y>0?p-c.width:-1,y+1<c.height?p+c.width:-1]){
      if(n<0||seen[n]||data[n*4+3]<32)continue;
      seen[n]=1;component.push(n);
     }
    }
    if(component.length>largest.length)largest=component;
   }
   if(largest.length<1000)throw Error('Missing dog silhouette: '+dog.slug);
   const mask=new Uint8Array(seen.length);let left=c.width,top=c.height,right=0,bottom=0;
   for(const p of largest){mask[p]=1;const x=p%c.width,y=Math.floor(p/c.width);left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x+1);bottom=Math.max(bottom,y+1);}
   for(let p=0;p<mask.length;p++)if(!mask[p])data[p*4+3]=0;
   ctx.putImageData(pixels,0,0);
   const width=right-left,height=bottom-top,scale=Math.min(dog.maxWidth/width,dog.maxHeight/height);
   const w=Number((width*scale).toFixed(2)),h=Number((height*scale).toFixed(2));
   const out=document.createElement('canvas');out.width=Math.ceil(w*2);out.height=Math.ceil(h*2);
   out.getContext('2d').drawImage(c,left,top,width,height,0,0,out.width,out.height);
   return {w,h,png:out.toDataURL('image/png').split(',')[1]};
  });
 },{source:source.toString('base64'),dogs});
 for(let i=0;i<dogs.length;i++){
  const dog=dogs[i],{w,h,png}=sprites[i],x=Number((dog.center-w/2).toFixed(2)),y=Number((dog.bottom-h).toFixed(2));
  const version=createHash('sha256').update(Buffer.from(png,'base64')).digest('hex').slice(0,12);
  const box=[x-5,y-5,w+10,h+10].map(n=>Number(n.toFixed(2))).join(' ');
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="720" viewBox="0 0 600 720" data-render-style="glossy-plastic" data-catalog-order="${dog.order}" data-asset-version="${version}" data-preview-box="${box}"><title>${dog.name}</title><image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" href="data:image/png;base64,${png}"/></svg>\n`;
  await writeFile(new URL(`animals/${dog.slug}__200__${dog.name}.svg`,root),svg);
 }
 console.log('Added three dogs at 200 ₽ each.');
}finally{await browser.close();}
