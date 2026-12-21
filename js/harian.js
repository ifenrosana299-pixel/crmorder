(() => {
 const form=document.querySelector('#daily'), find=s=>form.querySelector(s);
 const date=find('#d-date'), rows=find('#d-rows'), add=find('#d-add'), status=find('p'), save=find('#d-save');
 const demo=form.hasAttribute('data-demo');
 const tabs=['Repeat Order Sales','Repeat Order Reseller','Cross Sales'];
 let active=0, products=[], day='', dirty=false, existing=false;
 const key=()=> 'crm-sales-v2-'+day;
 const panels=tabs.map((title,i)=>{
   const button=document.createElement('button'), panel=document.createElement('div');
   button.type='button'; button.textContent=title; button.onclick=()=>show(i);
   find('nav').append(button); rows.append(panel);
   return panel;
 });
 function show(i){
   active=i;
   panels.forEach((panel,j)=>{
     panel.hidden=i!==j;
     find('nav').children[j].setAttribute('aria-pressed',String(i===j));
   });
   find('h2').textContent=tabs[i];
   add.textContent='+ Tambah produk';
 }
 function append(i,v={}){
   const row=document.createElement('article');
     row.innerHTML='<label class="wide">Nama produk<select name="produk" required><option value="">Pilih produk</option></select></label><label>Total closing<input name="closing" type="number" min="0" max="2147483647" required placeholder="0" inputmode="numeric"></label><label>Total botol<input name="botol" type="number" min="0" max="2147483647" required placeholder="0" inputmode="numeric"></label>';
     const select=row.querySelector('select');
     for(const name of products) select.add(new Option(name,name));
     if(v.produk && !products.includes(v.produk)) select.add(new Option(v.produk+' (arsip)',v.produk));
   for(const input of row.querySelectorAll('[name]')) input.value=v[input.name]??'';
   const remove=document.createElement('button');
   remove.type='button'; remove.textContent='Hapus baris';
   remove.onclick=()=>{row.remove(); changed();};
   row.append(remove); panels[i].append(row);
 }
 function changed(){dirty=true; status.textContent='Ada perubahan yang belum disimpan.';}
 find('fieldset').oninput=changed;
 add.onclick=()=>append(active);
 function lock(b){date.disabled=find('fieldset').disabled=save.disabled=b;}
 async function load(){
   lock(true); status.textContent='Memuat laporan…';
   day=date.value; dirty=false;
   panels.forEach(p=>p.replaceChildren());
   try{
     let report;
     if(demo){
       products=['Herbapil','Numata','Onaire','Primagold','Youzhi'];
       report=JSON.parse(localStorage.getItem(key()));
     }else{
       if(!currentUser) throw Error();
       const catalog=await sb.from('sku_produk').select('nama_produk').order('nama_produk');
       if(catalog.error) throw catalog.error;
       products=[...new Set(catalog.data.map(p=>p.nama_produk?.trim()).filter(Boolean))];
       const result=await sb.from('crm_laporan_harian').select('isi').eq('pemilik',currentUser.id).eq('tanggal',day).maybeSingle();
       if(result.error) throw result.error;
       report=result.data?.isi;
     }
     existing=!!report;
     tabs.forEach((title,i)=>{
       const lines=report?.[title];
       (lines?.length?lines:[{}]).forEach(v=>append(i,v));
     });
     show(active); lock(false);
     status.textContent=(existing?'Laporan tersimpan dibuka. ':'')+(demo?'Pratinjau • Data contoh disimpan di browser ini.':'Semua tab disimpan bersama untuk tanggal ini.')+(!products.length?' Katalog produk kosong.':'');
   }catch{
     day=''; date.disabled=false; status.textContent='Gagal memuat laporan atau katalog. Periksa akses dan buka kembali menu Harian.';
   }
 }
 date.onchange=()=>{
   if(!date.validity.valid || (dirty && !confirm('Buang perubahan yang belum disimpan?'))){date.value=day;return;}
   load();
 };
 window.loadDaily=()=>{
   date.max=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Jakarta'});
   if(!day){date.value=date.max;load();}
 };
 form.onsubmit=async e=>{
   e.preventDefault();
   if(save.disabled || !date.reportValidity() || date.value!==day)return;
   const isi={}; let total=0;
   for(const [i,panel] of panels.entries()){
     const lines=isi[tabs[i]]=[];
     for(const row of panel.children){
       const inputs=[...row.querySelectorAll('[name]')];
       if(inputs.every(el=>!el.value.trim()&&!el.validity.badInput))continue;
       for(const el of inputs)if(!el.validity.valid){show(i);el.reportValidity();return;}
       const item=Object.fromEntries(inputs.map(el=>[el.name,el.type==='number'?el.valueAsNumber:el.value.trim()]));
       if(lines.some(l=>l.produk===item.produk)){
         show(i);status.textContent='Gabungkan jumlah untuk produk yang sama dalam satu tab.';return;
       }
       lines.push(item); total++;
     }
   }
   if(!total && !existing){status.textContent='Isi minimal satu baris laporan.';return;}
   if(!total && !confirm('Kosongkan laporan tanggal ini?'))return;
   lock(true);
   try{
     if(demo)localStorage.setItem(key(),JSON.stringify(isi));
     else{
       const table=sb.from('crm_laporan_harian');
       const q=existing?table.update({isi}).eq('pemilik',currentUser.id).eq('tanggal',day):table.insert({tanggal:day,isi});
       const {error}=await q.select('tanggal').single();
       if(error)throw error;
     }
     existing=true; dirty=false;
     status.textContent='✓ Laporan '+day+' tersimpan '+(demo?'di browser ini.':'di server.');
   }catch{status.textContent='Gagal menyimpan. Periksa akses atau laporan yang sudah ada pada tanggal ini.';}
   finally{lock(false);}
 };
 if(demo)window.loadDaily();
})();
