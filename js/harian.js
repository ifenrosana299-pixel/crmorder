(() => {
 const form=document.querySelector('#daily'), find=s=>form.querySelector(s);
 const date=find('#d-date'), rows=find('#d-rows'), add=find('#d-add'), status=find('p'), save=find('#d-save');
 const card=find('fieldset');
 find('small').remove();
 find('h1').className='page-title';
 find('header').insertAdjacentHTML('beforeend','<div class="page-sub">Catat jumlah closing dan botol per produk untuk setiap jenis penjualan.</div>');
 date.parentElement.className='card';
 card.className='card';
 find('h2').className='card-title';
 add.className='btn-secondary';
 save.className='btn-submit';
 const retry=document.createElement('button');
 retry.type='button'; retry.className='btn-secondary'; retry.textContent='Coba lagi';
 retry.onclick=()=>{if(!dirty || confirm('Muat ulang dan buang perubahan yang belum disimpan?')) load();};
 const footer=document.createElement('footer');
 footer.append(status,retry,save);
 form.append(footer);
 const demo=form.hasAttribute('data-demo');
 const tabs=['Repeat Order Sales','Repeat Order Reseller','Cross Sales'];
 let active=0, products=[], day='', dirty=false, existing=false;
 const defaults=['Primagold','Herbapil','Youzhi','Onaire','Numata'];
 let localOnly=false, owner='';
 const codes=new Map();
 const key=()=>demo?'crm-sales-v2-'+day:'crm-draft:'+owner+':'+day;
 const notice=document.createElement('p');
 notice.setAttribute('role','note');
 footer.before(notice);
 const serverLabel=save.textContent;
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
 function productName(code,name){
   return code?.trim()==='NRA' || /^teh noardik$/i.test(name?.trim()) ? 'TEH NORADIX' : name?.trim();
 }
 function append(i,v={}){
   if(v.produk) v={...v,produk:productName(v.kode,v.produk)};
   const row=document.createElement('article');
     row.innerHTML='<label class="wide">Nama produk<select name="produk" required><option value="">Pilih produk</option></select></label><label>Total closing<input name="closing" type="number" min="0" max="2147483647" required placeholder="0" inputmode="numeric"></label><label>Total botol<input name="botol" type="number" min="0" max="2147483647" required placeholder="0" inputmode="numeric"></label>';
     const select=row.querySelector('select');
     for(const name of products){
       const code=codes.get(name) || (name===v.produk && v.kode);
       const option=new Option(code ? code+' — '+name : name,name);
       if(code) option.dataset.kode=code;
       select.add(option);
     }
     if(v.produk && !products.includes(v.produk)){
       const archived=new Option((v.kode?v.kode+' — ':'')+v.produk+' (arsip)',v.produk);
       if(v.kode) archived.dataset.kode=v.kode;
       select.add(archived);
     }
   for(const input of row.querySelectorAll('[name]')) input.value=v[input.name]??'';
   const remove=document.createElement('button');
   remove.className='btn-secondary'; remove.type='button'; remove.textContent='Hapus baris';
   remove.onclick=()=>{row.remove(); changed();};
   row.append(remove); panels[i].append(row);
 }
 function changed(){dirty=true; status.textContent='Ada perubahan yang belum disimpan.';}
 find('fieldset').oninput=changed;
 add.onclick=()=>append(active);
 function lock(b){date.disabled=find('fieldset').disabled=save.disabled=b;}
 async function load(){
   lock(true); show(active); retry.hidden=true;
   status.classList.remove('error');
   status.textContent='Memuat laporan…';
   notice.hidden=true;
   day=date.value; dirty=false; localOnly=false;
   save.textContent=serverLabel;
   panels.forEach(p=>p.replaceChildren());
   try{
     let report, restored=false;
     products=[...defaults]; codes.clear();
     if(demo){
       report=JSON.parse(localStorage.getItem(key()));
     }else{
       if(!currentUser) throw Error('login');
       owner=currentUser.id;
       const catalog=await Promise.resolve(sb.from('sku_produk').select('kode,nama_produk').order('nama_produk')).catch(()=>null);
       for(const row of catalog?.data||[]){
         const name=productName(row.kode,row.nama_produk);
         if(!name) continue;
         const product=products.find(p=>p.toLowerCase()===name.toLowerCase()) || name;
         if(!products.includes(product)) products.push(product);
         if(row.kode?.trim()) codes.set(product,row.kode.trim());
       }
       const result=await sb.from('crm_laporan_harian').select('isi').eq('pemilik',owner).eq('tanggal',day).maybeSingle();
       if(result.error){
         if(!['PGRST205','42P01'].includes(result.error.code))throw result.error;
         localOnly=true;
         save.textContent='Simpan draf di perangkat ini';
         retry.textContent='Cek server';
         retry.hidden=false;
         notice.hidden=false;
         notice.textContent='Tabel laporan belum tersedia. Draf hanya tersimpan di browser ini dan belum terkirim ke tim.';
       }
       report=result.data?.isi;
       if(!report){
         try{
           const draft=JSON.parse(localStorage.getItem(key()));
           if(draft){report=draft; restored=true;}
         }catch{}
       }
     }
     existing=!!report && (!restored || localOnly);
     tabs.forEach((title,i)=>{
       const lines=report?.[title];
       (lines?.length?lines:[{}]).forEach(v=>append(i,v));
     });
     show(active); add.disabled=false; lock(false);
     if(restored && !localOnly)dirty=true;
     status.textContent=restored?(localOnly?'Draf dibuka.':'Draf dibuka. Periksa lalu simpan untuk mengirim ke server.'):
       localOnly?'Isi produk, total closing dan total botol.':
       existing?'Laporan tersimpan dibuka.':'Semua tab disimpan bersama untuk tanggal ini.';
   }catch(error){
     day=''; date.disabled=false; retry.hidden=false;
     panels.forEach((panel,i)=>{
       panel.replaceChildren();
       append(i);
       panel.querySelectorAll('input,select,button').forEach(el=>el.disabled=true);
     });
     card.disabled=false; add.disabled=true;
     status.classList.add('error');
     status.textContent=error.message==='login'?'Silakan masuk kembali.':
       'Gagal memuat laporan harian. Periksa koneksi atau izin akses akun.';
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
       item.kode=row.querySelector('select').selectedOptions[0].dataset.kode || null;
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
     if(!demo && owner!==currentUser?.id)throw Error('login');
     if(demo || localOnly)localStorage.setItem(key(),JSON.stringify(isi));
     else{
       const table=sb.from('crm_laporan_harian');
       const q=existing?table.update({isi}).eq('pemilik',currentUser.id).eq('tanggal',day):table.insert({tanggal:day,isi});
       const {error}=await q.select('tanggal').single();
       if(error)throw error;
     }
     if(!demo && !localOnly){try{localStorage.removeItem(key());}catch{}}
     existing=true; dirty=false;
     status.textContent=localOnly?'✓ Draf disimpan di browser ini. Belum terkirim ke server.':'✓ Laporan '+day+' tersimpan '+(demo?'di browser ini.':'di server.');
   }catch{status.textContent=localOnly?'Draf gagal disimpan. Periksa izin penyimpanan browser.':'Gagal menyimpan. Periksa akses atau laporan yang sudah ada pada tanggal ini.';}
   finally{lock(false);}
 };
 if(demo)window.loadDaily();
})();
