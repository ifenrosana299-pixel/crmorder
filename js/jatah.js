(()=>{
 const el=k=>document.getElementById('ooq-'+k)
 const day=el('date'),cs=el('cs'),msg=el('msg'),take=el('get'),save=el('download')
 day.value=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Jakarta'})
 let rows=[],busy=false
 let expired=false
 function clear(){
  expired=true;rows=[];show()
  el('user').textContent='Sesi berubah. Masuk kembali.'
  msg.textContent='Muat ulang halaman untuk memakai akun baru.'
 }
 sb.auth.onAuthStateChange((event,session)=>{
  if(event==='SIGNED_OUT'||(currentUser?.id&&session?.user?.id&&session.user.id!==currentUser.id))clear()
 })
 async function verify(){
  const user=await getUser()
  if(expired||!user?.id||user.id!==currentUser?.id)throw Error('akun')
  const p=await getProfile(user.id)
  if(!p?.aktif||p.id!==user.id||!p.nama?.trim()||['admin','retur'].includes(p.role))throw Error('akun')
  return p
 }
 const sku=el('sku'),tabs=[...el('tabs').children]
 let tab=0
 const find=el('find')
 find.oninput=()=>show()
 const subset=()=>rows.filter(r=>[r.id,r.label,r.cs,r.nama,r.inisial,r.resi,r.akhir_resi,r.kabupaten,r.produk].join(' ').toLowerCase().includes(find.value.trim().toLowerCase())&&(!cs.value||cs.value===r.cs)&&(!sku.value||sku.value===r.produk))
 const filtered=()=>subset().filter(r=>!tab||(tab===2)===!!r.diambil)
 tabs.forEach((b,i)=>b.onclick=()=>{tab=i;show()})
 const selected=()=>Array.from(el('body').querySelectorAll(':checked'),x=>x.value)
 const time=r=>r.diambil?new Date(r.diambil).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'}):'Tersedia'
 const all=el('all'),reset=el('reset'),excel=el('excel')
 const limit=500
 let exporting=false
 const boxes=()=>Array.from(el('body').querySelectorAll('input'))
 all.onclick=()=>{
  let room=limit-selected().length
  for(const box of boxes()){
   if(!room)break
   if(!box.checked){box.checked=true;room--}
  }
  buttons()
 }
 reset.onclick=()=>{boxes().forEach(box=>box.checked=false);buttons()}
 function buttons(){
  const n=selected().length,available=boxes()
  const count=Math.min(limit,available.length)
  all.disabled=busy||n>=count
  all.textContent=available.length>limit?'Pilih 500':'Pilih semua ('+count+')'
  reset.disabled=busy||!n
  available.forEach(box=>box.disabled=!box.checked&&n>=limit)
  take.textContent='Ambil pilihan ('+n+')'
  take.disabled=busy||!n||n>limit
  save.disabled=excel.disabled=busy||exporting||!filtered().some(r=>r.diambil)
 }
 function sheet(list){
  const lines=[['Tanggal','Nama Customer','No HP','Produk 1','Jumlah','Produk 2','Jumlah 2','CS','RESI','TOTAL COD','CRM','EKSPEDISI','KELURAHAN','KECAMATAN','KABUPATEN','PROVINSI','ADV','PROMO','KELUHAN','DASHBOARD']]
  for(const r of list){
   const [customer,detail='',promo='']=String(r.nama||'').split('|').map(x=>x.trim())
   const parts=[...detail.toUpperCase().matchAll(/\b([A-Z]+)\s*(\d+)\b/g)]
   const first=parts[0]?.[1]===r.produk?parts[0]:null
   const second=first?parts[1]:null
   const payment=String(r.bayar||'').trim()
   const courier=r.ekspedisi||payment.replace(/^(COD|TRANSFER|TF)\b\s*/i,'')
   const cod=/^COD\b/i.test(payment)?r.total:/^(TRANSFER|TF)\b/i.test(payment)?0:''
   lines.push([day.value,customer,r.hp,r.produk,first?.[2]??r.qty,r.produk2||second?.[1],
    r.qty2||second?.[2],r.label,r.resi,cod,r.crm,courier,r.kelurahan,r.kecamatan,r.kabupaten,r.provinsi,r.adv,r.promo||promo,r.keluhan,r.dashboard])
  }
  return lines
 }
 function show(info=''){
  const body=el('body'),list=filtered(),mine=list.filter(r=>r.diambil).length
  const base=subset(),owned=base.filter(x=>x.diambil).length
  tabs.forEach((b,i)=>{
   b.setAttribute('aria-pressed',String(i===tab))
   b.querySelector('b').textContent=[base.length,base.length-owned,owned][i]
  })
  body.replaceChildren()
  msg.textContent=info+' '+(list.length-mine)+' tersedia · '+mine+' milik saya. '+(mine?'CSV dan Excel berisi semua pesanan milik saya sesuai filter.':'Pilih hingga 500 pesanan, lalu klik Ambil pilihan untuk mengunduh CSV atau Excel.')
  if(!list.length)msg.textContent=info+' Belum ada pesanan untuk pilihan ini.'
  const preview=list.some(r=>r.inisial||r.akhir_resi)||mine
  const [,...cells]=sheet(list)
  const head=el('head');head.replaceChildren()
  const titles=['Pilih','ID pesanan','CS','Produk']
  if(preview)titles.push('Pelanggan','Resi','Kabupaten','Total COD','Ekspedisi')
  titles.push('Aturan OO','Status','Pengambilan')
  if(mine)titles.push('No HP','Kelurahan','Kecamatan','Provinsi','ADV','Promo','Keluhan','Dashboard')
  for(const title of titles){
   const th=document.createElement('th');th.textContent=title;head.append(th)
  }
  for(const [idx,r] of list.entries()){
   const tr=body.insertRow(),cell=tr.insertCell()
   if(!r.diambil){
    const box=document.createElement('input')
    box.type='checkbox';box.value=r.id;box.onchange=buttons;box.setAttribute('aria-label','Pilih '+r.id)
    cell.append(box);tr.onclick=e=>{if(e.target!==box)box.click()}
   }
   const c=cells[idx],amt=r.diambil?c[9]:r.cod
   const values=[r.id,r.label||r.cs,r.produk]
   if(preview)values.push(r.diambil?c[1]:r.inisial,r.resi||r.akhir_resi,r.kabupaten,
    amt!=null&&amt!==''&&Number.isFinite(Number(amt))?'Rp '+Number(amt).toLocaleString('id-ID'):null,c[11])
   values.push(r.oo,r.status,time(r))
   if(mine)values.push(c[2],...c.slice(12))
   for(const value of values)tr.insertCell().textContent=value||'—'
   if(c[4]||c[5]){
    const note=document.createElement('small')
    note.textContent=[c[4]?'× '+c[4]:'',c[5]?'+ '+c[5]+' × '+(c[6]||'—'):''].join(' ')
    tr.cells[3].append(note)
   }
  }
  buttons()
 }
 async function load(ids=null){
  if(busy||!day.value)return
  busy=true
  sku.disabled=true;tabs.forEach(b=>b.disabled=true)
  day.disabled=cs.disabled=el('load').disabled=true
  find.disabled=true;rows=[];show();msg.textContent='Memuat…'
  try{
   const owner=await verify()
   const {data,error}=await sb.rpc('br_live_saya',{h:day.value,pilihan:ids})
   if(error)throw error
   if(owner.id!==currentUser?.id||expired)throw Error()
   el('user').textContent='Pengambilan atas nama '+owner.nama
   rows=data.rows
   const prev=sku.value
   sku.replaceChildren(new Option('Semua produk',''))
   for(const item of [...new Set(rows.map(r=>r.produk))].sort())sku.add(new Option(item,item))
   if([...sku.options].some(o=>o.value===prev))sku.value=prev
   if(ids&&data.baru.length)tab=2
   const before=cs.value
   cs.replaceChildren(new Option('Semua CS',''))
   for(const [key,label] of new Map(rows.map(r=>[r.cs,r.label||r.cs])))cs.add(new Option(label,key))
   if(before&&!rows.some(r=>r.cs===before))cs.add(new Option(before,before))
   cs.value=before
   show(ids?data.baru.length+' dari '+ids.length+' berhasil diambil. Sisanya sudah tidak tersedia.':'')
  }catch(err){
   rows=[];show();tabs.forEach(b=>b.querySelector('b').textContent='–')
   if(err.code==='PGRST202')msg.textContent='Bagi Resi belum diaktifkan oleh admin.'
   else if(err.message==='inactive')msg.textContent='Akses Bagi Resi belum aktif untuk akun ini. ID akun Anda '+currentUser.id
   else msg.textContent=err.message==='akun'?'Akun tidak aktif atau sesi berubah. Silakan masuk kembali.':'Data belum dapat dikonfirmasi. Periksa koneksi dan muat ulang.'
  }
  finally{find.disabled=false;sku.disabled=false;tabs.forEach(b=>b.disabled=false);busy=day.disabled=cs.disabled=el('load').disabled=false;buttons()}
 }
 cs.onchange=sku.onchange=()=>show()
 day.onchange=()=>{find.value='';sku.replaceChildren();tab=0;rows=[];cs.replaceChildren();show();if(day.value)load()}
 take.onclick=()=>{const ids=selected()
  const match=rows.filter(r=>ids.includes(r.id)&&r.oo==='Sesuai OO').length
  const off=rows.filter(r=>ids.includes(r.id)&&r.oo==='Di luar OO').length
  if(ids.length&&confirm(match+' sesuai OO, '+off+' di luar OO, '+(ids.length-match-off)+' belum diatur. Ambil '+ids.length+' pesanan?'))load(ids)}
 el('load').onclick=()=>load()
 window.loadJatah=()=>load()
 save.onclick=()=>download('csv')
 excel.onclick=()=>download('xlsx')
 async function download(format){
  if(expired||busy||exporting)return
  exporting=true
  buttons()
  try{
   try{await verify()}catch{clear();return}
   if(expired||busy)return
   const list=filtered().filter(r=>r.diambil)
   if(!list.length)return
   const lines=sheet(list),date=day.value
   let blob
   if(format==='xlsx'){
    const cells=lines.map((row,i)=>row.map((v,j)=>{
     if(!i)return {value:v,fontWeight:'bold',backgroundColor:'#155E56',color:'#FFFFFF'}
     if([4,6,9].includes(j)&&/^\d+(\.\d+)?$/.test(String(v)))return {type:Number,value:Number(v)}
     return {type:String,value:String(v??'')}
    }))
    const columns=[15,30,21,16,12,16,13,22,26,17,22,18,23,23,24,25,20,18,35,25].map(width=>({width}))
    blob=await writeXlsxFile(cells,{columns,stickyRowsCount:1,sheet:'Data CS'})
   }else{
    const csv=lines.map(row=>row.map(v=>'"'+String(v??'').replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
    blob=new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'})
   }
   if(expired)return
   const a=document.createElement('a')
   a.href=URL.createObjectURL(blob)
   a.download='Data-CS-'+date+'.'+format
   a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),3000)
  }catch{
   msg.textContent='Unduhan gagal. Muat ulang dan coba lagi dari Milik saya.'
  }finally{exporting=false;buttons()}
 }
 buttons()
})()
