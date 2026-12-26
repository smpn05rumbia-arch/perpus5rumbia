// Dipakai bersama oleh aplikasi dan halaman siswa: mengambil daftar buku dari skrip Google, lalu membaca kelas dan mapel dari nama folder.
self.BukuDigital=(()=>{
const ROMAWI=['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'],R=/(?:^|[^\p{L}\d])(?:kelas|kls)[\s._:-]*(XII|XI|X|IX|VIII|VII|VI|V|IV|III|II|I|1[0-2]|[1-9])(?![\p{L}\d])/iu,R_FOLDER=/^\s*(XII|XI|X|IX|VIII|VII|VI|V|IV|III|II|I|1[0-2]|[1-9])\s*$/i;
const rom=x=>x?/\d/.test(x)?ROMAWI[x-1]:x.toUpperCase():'',kelas=(t,folder)=>rom((R.exec(t)||folder&&R_FOLDER.exec(t)||[])[1]);
const rapi=t=>t.replace(/_+/g,' ').replace(/\s+/g,' ').trim();
function urai(b){
 if(!/^[-\w]{10,}$/.test(b.i||''))return null;
 const p=(b.p||[]).map(rapi),nama=rapi(String(b.n||'').replace(/\.(pdf|epub|docx?|pptx?|xlsx?|jpe?g|png|mp4|mp3)$/i,''));
 let k='';for(const x of p)k=k||kelas(x,true);k=k||kelas(nama);
 const m=p.find(x=>!kelas(x,true))||'';
 return{id:b.i,judul:nama||'Tanpa judul',kelas:k,mapel:m,ukuran:+b.u||0,jenis:b.t||'',ringan:!!b.r}}
const susun=a=>a.map(urai).filter(Boolean).sort((a,b)=>(a.kelas?ROMAWI.indexOf(a.kelas):99)-(b.kelas?ROMAWI.indexOf(b.kelas):99)||a.mapel.localeCompare(b.mapel,'id')||a.judul.localeCompare(b.judul,'id',{numeric:true}));
const simpan=()=>{try{const o=JSON.parse(localStorage.getItem('bukuDigital')||'null');return o&&o.alamat===self.BUKU_DIGITAL_URL?{...o.d,buku:susun(o.d.buku),dariSimpanan:true}:null}catch{return null}};
async function ambil(){
 const u=self.BUKU_DIGITAL_URL;if(!u)throw Error('Folder Drive belum dihubungkan.');
 if(!/^https:\/\/script\.google\.com\/.+\/exec$/.test(u)&&!/^http:\/\/localhost[:/]/.test(u))throw Error('Alamat skrip di config.js harus berakhiran /exec.');
 let d;const c=new AbortController(),t=setTimeout(()=>c.abort(),30000);
 try{const r=await fetch(u+'?v=3',{signal:c.signal});d=JSON.parse(await r.text())}catch(e){throw Error(e instanceof SyntaxError?'Skrip Google belum dibuka untuk "Siapa saja". Periksa lagi deployment-nya.':navigator.onLine===false?'Tidak ada internet.':'Daftar buku belum bisa diambil. Periksa internet, lalu coba lagi.')}finally{clearTimeout(t)}
 if(!d||!d.ok||!Array.isArray(d.buku))throw Error(d?.galat||'Jawaban skrip Google tidak dikenali.');
 try{localStorage.setItem('bukuDigital',JSON.stringify({alamat:u,d}))}catch{}
 return{...d,buku:susun(d.buku)}}
// Mengirim perintah ke skrip Google. text/plain supaya browser tidak perlu izin tambahan.
async function perintah(isi){const c=new AbortController(),t=setTimeout(()=>c.abort(),180000);let d;
 try{const r=await fetch(self.BUKU_DIGITAL_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(isi),signal:c.signal});d=JSON.parse(await r.text())}
 catch(e){throw Object.assign(Error(e instanceof SyntaxError?'Skrip Google belum menerima unggahan. Pastikan Kode.gs versi terbaru sudah diterapkan sebagai versi baru.':'Koneksi terputus.'),{putus:!(e instanceof SyntaxError)})}finally{clearTimeout(t)}
 if(!d?.ok)throw Error(d?.galat||'Jawaban skrip Google tidak dikenali.');return d}
const kode64=b=>new Promise((y,n)=>{const r=new FileReader();r.onload=()=>y(r.result.slice(r.result.indexOf(',')+1));r.onerror=()=>n(Error('Berkas tidak bisa dibaca.'));r.readAsDataURL(b)});
const BAGIAN=4*1024*1024;
// Dikirim per 4 MB. Bila koneksi putus, dilanjutkan dari bagian terakhir yang sudah sampai.
async function unggah(berkas,{token,nama,jalur},maju=()=>{},jeda=2000){
 if(await berkas.slice(0,4).text()!=='%PDF')throw Error('Berkas ini bukan PDF.');
 const{kunci}=await perintah({aksi:'mulai',token,nama,jalur,ukuran:berkas.size});let p=0,gagal=0;
 for(;;){let r;try{r=await perintah({aksi:'bagian',kunci,awal:p,data:await kode64(berkas.slice(p,p+BAGIAN))})}
  catch(e){if(!e.putus||++gagal>6)throw e;maju(p/berkas.size,true);await new Promise(y=>setTimeout(y,jeda*gagal));try{r=await perintah({aksi:'posisi',kunci})}catch(x){if(!x.putus)throw x;continue}}
  if(r.selesai){maju(1);return r.id}if(r.berikut>p)gagal=0;else if(++gagal>6)throw Error('Unggahan tidak maju. Coba lagi.');p=r.berikut;maju(p/berkas.size)}}
// Mengecilkan PDF di komputer petugas. Mengembalikan null bila tidak bisa atau tidak jadi lebih kecil, supaya berkas asli yang dipakai.
const kecilkan=(berkas,maju=()=>{})=>new Promise(y=>{let w,t;const usai=h=>{clearTimeout(t);w?.terminate();y(h)},jaga=ms=>{clearTimeout(t);t=setTimeout(()=>usai(null),ms)};
 try{w=new Worker(new URL('pustaka/pengecil-pdf.js',location.href))}catch{return usai(null)}
 jaga(300000);w.onerror=()=>usai(null);w.onmessage=e=>{const d=e.data;if(d.maju){jaga(120000);maju(d.maju)}else usai(d.hasil&&d.hasil.size<berkas.size*.85?d.hasil:null)};w.postMessage(berkas)});
// Mengambil berkas utuh dari Drive lewat skrip, untuk mengecilkan buku yang sudah telanjur diunggah.
async function ambilUtuh(b,maju=()=>{}){const n=Math.ceil(b.ukuran/POTONGAN),a=[];let j=0;
 await Promise.all(Array.from({length:n},(_,i)=>giliran(async()=>{for(let k=0;;k++)try{const d=await minta({baca:b.id,potong:i});a[i]=Uint8Array.from(atob(d.data),c=>c.charCodeAt(0));maju(++j/n);return}catch(e){if(e.tetap||k>=4)throw e;await tunda(1000*2**k)}})));
 const h=new Blob(a,{type:'application/pdf'});if(h.size!==b.ukuran)throw Error('Berkasnya belum terambil lengkap. Coba lagi.');return h}
const CONTOH=susun([['Matematika Kelas VII',['Kelas VII','Matematika']],['Matematika Kelas VIII',['Kelas VIII','Matematika']],['Matematika Kelas IX',['Kelas IX','Matematika']],['IPA Kelas VII',['Kelas VII','IPA']],['IPA Kelas VIII',['Kelas VIII','IPA']],['Bahasa Indonesia Kelas VII',['Kelas VII','Bahasa Indonesia']],['Bahasa Indonesia Kelas IX',['Kelas IX','Bahasa Indonesia']],['Modul PJOK Bola Voli',['Kelas VII','PJOK']],['Kumpulan Cerita Rakyat',['Buku cerita']]].map(([n,p],i)=>({i:'contoh-buku-'+i,n:n+'.pdf',p,t:'application/pdf',u:(i+3)*1.7e6})));
const google=b=>/^application\/vnd\.google-apps\.(document|presentation|spreadsheet|drawing)$/.test(b.jenis);
// ---------- membaca buku lewat skrip, tanpa membuka Drive ----------
const POTONGAN=1024*1024,tunda=ms=>new Promise(y=>setTimeout(y,ms));let jalan=0;const antri=[];
const giliran=async f=>{if(jalan>=5)await new Promise(y=>antri.push(y));jalan++;try{return await f()}finally{jalan--;antri.shift()?.()}};
async function minta(q){const c=new AbortController(),t=setTimeout(()=>c.abort(),60000);
 try{const r=await fetch(self.BUKU_DIGITAL_URL+'?'+new URLSearchParams(q),{signal:c.signal}),d=JSON.parse(await r.text());if(!d.ok)throw Object.assign(Error(d.galat||'Buku belum bisa dibuka.'),{tetap:true});return d}finally{clearTimeout(t)}}
// Potongan yang sudah dibaca disimpan di HP, jadi membuka buku yang sama lagi lebih cepat dan hemat kuota.
const laci=()=>self.caches?caches.open('buku-digital').catch(()=>null):null;
async function potongan(b,n){
 const kunci=new URL(`potongan/${b.id}/${b.ukuran}/${n}`,location.href).href,l=await laci();
 try{const a=await l?.match(kunci);if(a)return{total:+a.headers.get('X-Total'),utuh:a.headers.get('X-Utuh')==='1',isi:new Uint8Array(await a.arrayBuffer())}}catch{}
 return giliran(async()=>{for(let i=0;;i++)try{
   const d=await minta({baca:b.id,potong:n}),isi=Uint8Array.from(atob(d.data),c=>c.charCodeAt(0));
   l?.put(kunci,new Response(isi.slice(),{headers:{'X-Total':d.total,'X-Utuh':d.utuh?'1':'0'}})).catch(()=>{});return{total:d.total,utuh:!!d.utuh,isi}}
  catch(e){if(e.tetap||i>=3)throw e;await tunda(900*2**i+Math.random()*900)}})}
// Menyimpan lima buku terakhir saja supaya HP tidak penuh.
async function rapikanLaci(id){try{const a=[id,...JSON.parse(localStorage.getItem('bukuTerakhir')||'[]').filter(x=>x!==id)].slice(0,5);localStorage.setItem('bukuTerakhir',JSON.stringify(a));const l=await laci();for(const k of await l.keys())if(k.url.includes('/potongan/')&&!a.some(x=>k.url.includes('/potongan/'+x+'/')))l.delete(k)}catch{}}
let pdfjs;const muatPdf=()=>pdfjs||(pdfjs=new Promise((y,n)=>{const dasar=new URL('../pustaka/',location.href).href,e=document.createElement('script');e.src=dasar+'pdf.min.js';e.onload=()=>{pdfjsLib.GlobalWorkerOptions.workerSrc=dasar+'pdf.worker.min.js';y(pdfjsLib)};e.onerror=()=>{pdfjs=null;e.remove();n(Error('Koneksi terputus.'))};document.head.append(e)}));
// Mesin pembaca disiapkan selagi siswa masih memilih buku.
let mesin;const siapkan=()=>muatPdf().then(L=>{if(!mesin||mesin.destroyed)mesin=new L.PDFWorker();return L});
// Hanya potongan yang dibutuhkan halaman yang sedang dibaca yang diambil. ulangi() dipanggil bila koneksi putus di tengah membaca.
async function dokumen(b,ulangi){
 // Awal dan akhir berkas selalu dibutuhkan, jadi diambil bersamaan dengan mesin pembaca.
 const ujung=google(b)?0:Math.floor((b.ukuran-1)/POTONGAN),akhir=ujung>0?potongan(b,ujung).catch(()=>null):null;
 const[L,p]=await Promise.all([siapkan(),potongan(b,0)]),umum={isEvalSupported:false,disableAutoFetch:true,disableStream:true,worker:mesin};rapikanLaci(b.id);
 if(p.utuh||p.isi.length>=p.total)return L.getDocument({...umum,data:p.isi}).promise;
 const ada=new Map([[0,Promise.resolve(p)]]),habis=Math.floor((p.total-1)/POTONGAN),hemat=navigator.connection?.saveData,duluan=new Map(),ambilP=n=>{if(!ada.has(n))ada.set(n,(async()=>{const x=await(n===ujung?akhir:duluan.get(n));if(x)return x;for(;;)try{return await potongan(b,n)}catch(e){await ulangi(e)}})());return ada.get(n)};
 const T=new L.PDFDataRangeTransport(p.total,null);
 T.requestDataRange=async(a,z)=>{const h=new Uint8Array(z-a),s1=Math.floor((z-1)/POTONGAN);for(let n=Math.floor(a/POTONGAN);n<=s1;n++)ambilP(n);for(let n=Math.floor(a/POTONGAN);n*POTONGAN<z;n++){const x=(await ambilP(n)).isi,o=n*POTONGAN,d=Math.max(a,o),s=Math.min(z,o+x.length);h.set(x.subarray(d-o,s-o),d-a)}T.onDataRange(a,h);
  // Lanjutannya diambil lebih dulu supaya halaman berikutnya langsung siap.
  if(!hemat&&s1<habis&&!ada.has(s1+1)&&!duluan.has(s1+1))duluan.set(s1+1,potongan(b,s1+1).catch(()=>{duluan.delete(s1+1)}))};
 return L.getDocument({...umum,range:T,rangeChunkSize:131072}).promise}
return{unggah,hapus:(id,token)=>perintah({aksi:'hapus',id,token}),namaRapi:t=>rapi(t.replace(/\.pdf$/i,'')),kelasNama:t=>kelas(t),ambil,simpan,susun,CONTOH,ROMAWI,dokumen,siapkan,kecilkan,ambilUtuh,
 bisaDibaca:b=>google(b)||b.jenis==='application/pdf',
 // Sampul disimpan seminggu di HP
 async sampul(ids){const l=await laci(),k=i=>new URL('sampul/'+i,location.href).href,o={},cari=[];
  for(const i of ids){let a;try{a=await l?.match(k(i))}catch{}if(a&&Date.now()-a.headers.get('X-Waktu')<6048e5)o[i]=await a.text();else cari.push(i)}
  if(cari.length){const d=(await giliran(()=>minta({sampul:cari.join(',')}))).sampul;for(const[i,x]of Object.entries(d)){o[i]=x;if(x)l?.put(k(i),new Response(x,{headers:{'X-Waktu':Date.now()}})).catch(()=>{})}}return o},
 // Halaman digambar oleh Google, jadi ringan di HP. Dibuka di dalam bingkai yang tidak bisa membuka Drive.
 bacaRingan:b=>`https://drive.google.com/file/d/${b.id}/preview`}
})();
