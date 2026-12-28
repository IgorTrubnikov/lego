import {test,expect} from '@playwright/test';

const tab=(page,id)=>page.locator('#tab-'+id).click();
const pick=(page,id)=>page.locator('[data-part="'+id+'"]').click();
const hairstyle='#figure [data-layer="hair"], #figure [data-layer="hair-back"]';

test('paired heads replace both hair layers, lock the chooser and leave one item in the order',async({page})=>{
 test.setTimeout(60000);
 await page.goto('/');
 const parts=await page.evaluate(async()=>(await import('./catalog.js')).default);
 const original=parts.find(p=>p.id==='hair-winter-style-02');
 const paired=parts.filter(p=>p.fixedHair);
 expect(paired.map(p=>p.id).sort()).toEqual(['face-paired-hearts','face-paired-kisses']);
 await pick(page,original.id);
 await expect(page.locator(hairstyle)).toHaveCount(1);
 for(const face of paired){
  await tab(page,'face');
  await pick(page,face.id);
  await page.reload();
  await expect(page.locator(hairstyle)).toHaveCount(0);
  await expect(page.locator('#figure [data-layer="face"]')).toHaveAttribute('href',face.image);
  await expect(page.locator('#outfit-note')).toContainText('смените лицо');
  await expect(page.locator('#catalog [data-part]:enabled')).toHaveCount(0);
  await expect(page.locator('#total')).toHaveText(/550/);
  const check=await page.evaluate(async()=>{
   const {choosePart,figureScene}=await import('./parts.js');
   const {default:catalog}=await import('./catalog.js');
   const draft=JSON.parse(localStorage.getItem('teuilor-selection-v1'));
   const next=choosePart(draft,'hair','hair-winter-gear-4',catalog);
   return [next.hair,figureScene(next,catalog).layers.map(p=>p.category)];
  });
  expect(check).toEqual([original.id,['legs','torso','face']]);
 }
 await page.locator('#add-cart').click();
 await expect(page.locator('.cart-item')).toHaveCount(1);
 await page.reload();
 const details=await page.evaluate(()=>JSON.parse(localStorage.getItem('teuilor-cart-v1')).items[0].details);
 expect(details.some(p=>p.category==='hair')).toBe(false);
 expect(details.filter(p=>p.category==='face').map(p=>p.id)).toEqual([paired.at(-1).id]);
 await page.locator('[data-cart-edit]').click();
 await expect(page.locator(hairstyle)).toHaveCount(0);
 await tab(page,'face');
 await pick(page,'face-catalog-58');
 await expect(page.locator(hairstyle)).toHaveCount(1);
 await tab(page,'hair');
 await expect(page.locator('[data-part="'+original.id+'"]')).toHaveAttribute('aria-pressed','true');
 await pick(page,'hair-winter-gear-4');
 await expect(page.locator(hairstyle)).toHaveCount(1);
});

test('the clear visor preserves eyes and smile in the exported PNG',async({page})=>{
 await page.goto('/');
 await pick(page,'hair-winter-gear-4');
 await page.reload();
 await expect(page.locator('#figure [data-layer="hair"]')).toHaveAttribute('href',/winter-gear-4__/);
 const result=await page.evaluate(async()=>{
  const {createFigurePng}=await import('./export-image.js');
  const {default:parts}=await import('./catalog.js');
  const draft=JSON.parse(localStorage.getItem('teuilor-selection-v1'));
  async function pixels(hair){
   const image=await createImageBitmap(await createFigurePng({...draft,hair},parts));
   const canvas=document.createElement('canvas');
   canvas.width=image.width;canvas.height=image.height;
   const ctx=canvas.getContext('2d');
   ctx.drawImage(image,0,0);
   return ctx.getImageData(0,0,image.width,image.height).data;
  }
  const plain=await pixels(null),helmet=await pixels(draft.hair);
  function difference(x,y,w,h){
   let changed=0;
   for(let j=y*2;j<(y+h)*2;j++)for(let i=x*2;i<(x+w)*2;i++){
    const k=4*(1200*j+i);
    if(Math.abs(helmet[k]-plain[k])+Math.abs(helmet[k+1]-plain[k+1])+Math.abs(helmet[k+2]-plain[k+2])>18)changed++;
   }
   return changed/(4*w*h);
  }
  return {eyes:difference(257,235,86,27),smile:difference(265,264,70,24),shell:difference(265,148,70,24)};
 });
 expect(result.shell).toBeGreaterThan(.9);
 expect(result.eyes).toBeLessThan(.01);
 expect(result.smile).toBeLessThan(.01);
});
