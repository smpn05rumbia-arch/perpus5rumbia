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
 return{id:b.i,judul:nama||'Tanpa judul',kelas:k,mapel:m,ukuran:+b.u||0,jenis:b.t||''}}
const susun=a=>a.map(urai).filter(Boolean).sort((a,b)=>(a.kelas?ROMAWI.indexOf(a.kelas):99)-(b.kelas?ROMAWI.indexOf(b.kelas):99)||a.mapel.localeCompare(b.mapel,'id')||a.judul.localeCompare(b.judul,'id',{numeric:true}));
const simpan=()=>{try{const o=JSON.parse(localStorage.getItem('bukuDigital')||'null');return o&&o.alamat===self.BUKU_DIGITAL_URL?{...o.d,buku:susun(o.d.buku),dariSimpanan:true}:null}catch{return null}};
async function ambil(){
 const u=self.BUKU_DIGITAL_URL;if(!u)throw Error('Folder Drive belum dihubungkan.');
 if(!/^https:\/\/script\.google\.com\/.+\/exec$/.test(u)&&!/^http:\/\/localhost[:/]/.test(u))throw Error('Alamat skrip di config.js harus berakhiran /exec.');
 let d;const c=new AbortController(),t=setTimeout(()=>c.abort(),30000);
 try{const r=await fetch(u,{signal:c.signal});d=JSON.parse(await r.text())}catch(e){throw Error(e instanceof SyntaxError?'Skrip Google belum dibuka untuk "Siapa saja". Periksa lagi deployment-nya.':navigator.onLine===false?'Tidak ada internet.':'Daftar buku belum bisa diambil. Periksa internet, lalu coba lagi.')}finally{clearTimeout(t)}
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
const POTONGAN=1024*1024,tunda=ms=>new Promise(y=>setTimeout(y,ms));let jalan=0;const antri=[];
const giliran=async f=>{if(jalan>=5)await new Promise(y=>antri.push(y));jalan++;try{return await f()}finally{jalan--;antri.shift()?.()}};
async function minta(q){const c=new AbortController(),t=setTimeout(()=>c.abort(),60000);
 try{const r=await fetch(self.BUKU_DIGITAL_URL+'?'+new URLSearchParams(q),{signal:c.signal}),d=JSON.parse(await r.text());if(!d.ok)throw Object.assign(Error(d.galat||'Buku belum bisa dibuka.'),{tetap:true});return d}finally{clearTimeout(t)}}
// Mengecilkan PDF di komputer petugas. Mengembalikan {hasil} atau {sebab}. Bila tidak ada hasil, berkas asli yang dipakai.
const kecilkan=(berkas,maju=()=>{})=>new Promise(y=>{let w,t;const usai=h=>{clearTimeout(t);w?.terminate();y(h)},jaga=ms=>{clearTimeout(t);t=setTimeout(()=>usai({sebab:'terlalu lama diproses'}),ms)};
 try{w=new Worker(new URL('pustaka/pengecil-pdf.js',location.href))}catch{return usai({sebab:'browser ini belum mendukung'})}
 jaga(300000);w.onerror=()=>usai({sebab:'alatnya gagal dimuat'});w.onmessage=e=>{const d=e.data;if(d.maju){jaga(120000);maju(d.maju)}else usai(d.galat?{sebab:/fetch|unduh|network/i.test(d.galat)?'alatnya belum bisa diunduh':/memory|alloc|OOM/i.test(d.galat)?'memori komputer tidak cukup':'berkas ini tidak bisa diolah'}:d.hasil.size<berkas.size*.85?{hasil:d.hasil}:{sebab:'isinya sudah padat'})};w.postMessage(berkas)});
// Mengambil berkas utuh dari Drive lewat skrip, untuk mengecilkan buku yang sudah telanjur diunggah.
async function ambilUtuh(b,maju=()=>{}){const n=Math.ceil(b.ukuran/POTONGAN),a=[];let j=0;
 await Promise.all(Array.from({length:n},(_,i)=>giliran(async()=>{for(let k=0;;k++)try{const d=await minta({baca:b.id,potong:i});a[i]=Uint8Array.from(atob(d.data),c=>c.charCodeAt(0));maju(++j/n);return}catch(e){if(e.tetap||k>=4)throw e;await tunda(1000*2**k)}})));
 const h=new Blob(a,{type:'application/pdf'});if(h.size!==b.ukuran)throw Error('Berkasnya belum terambil lengkap. Coba lagi.');return h}
const CONTOH=susun([['Matematika Kelas VII',['Kelas VII','Matematika']],['Matematika Kelas VIII',['Kelas VIII','Matematika']],['Matematika Kelas IX',['Kelas IX','Matematika']],['IPA Kelas VII',['Kelas VII','IPA']],['IPA Kelas VIII',['Kelas VIII','IPA']],['Bahasa Indonesia Kelas VII',['Kelas VII','Bahasa Indonesia']],['Bahasa Indonesia Kelas IX',['Kelas IX','Bahasa Indonesia']],['Modul PJOK Bola Voli',['Kelas VII','PJOK']],['Kumpulan Cerita Rakyat',['Buku cerita']]].map(([n,p],i)=>({i:'contoh-buku-'+i,n:n+'.pdf',p,t:'application/pdf',u:(i+3)*1.7e6})));
const google=b=>b.jenis.startsWith('application/vnd.google-apps.'),jalurG=b=>({'document':'document','presentation':'presentation','spreadsheet':'spreadsheets'})[b.jenis.split('.').pop()];
return{unggah,hapus:(id,token)=>perintah({aksi:'hapus',id,token}),namaRapi:t=>rapi(t.replace(/\.pdf$/i,'')),kelasNama:t=>kelas(t),ambil,simpan,susun,CONTOH,ROMAWI,kecilkan,ambilUtuh,
 baca:b=>google(b)&&jalurG(b)?`https://docs.google.com/${jalurG(b)}/d/${b.id}/preview`:`https://drive.google.com/file/d/${b.id}/preview`,
 buka:b=>google(b)&&jalurG(b)?`https://docs.google.com/${jalurG(b)}/d/${b.id}/view`:`https://drive.google.com/file/d/${b.id}/view`,
 unduh:b=>google(b)?jalurG(b)?`https://docs.google.com/${jalurG(b)}/d/${b.id}/export${jalurG(b)==='presentation'?'/pdf':'?format=pdf'}`:'':`https://drive.google.com/uc?export=download&id=${b.id}`,
 sampul:b=>`https://drive.google.com/thumbnail?id=${b.id}&sz=w320`}
})();
