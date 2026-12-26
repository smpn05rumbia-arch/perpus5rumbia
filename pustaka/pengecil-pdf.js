// Mengecilkan PDF di komputer petugas sebelum diunggah. Gambar diturunkan ke 150 titik per inci, tulisan tetap tajam.
// Memakai Ghostscript (lisensi AGPL-3.0, sumber: https://github.com/jsscheller/ghostscript-wasm), diunduh sekali lalu disimpan di browser.
const ASAL='https://cdn.jsdelivr.net/npm/@jspawn/ghostscript-wasm@0.0.2/',SIDIK={'gs.js':'sha384-v3VW0yBONkKtZ5KiciD5wg/rgQBbDYVR7TP1J88obzveRDWQKmfKFfL2icuBVoBX','gs.wasm':'sha384-Ge6T6CfPVwH/AnZksXP3eV9ayuAMqKW2fb+D0/dN6XdUnh7QCk7tCEMncNMGZCIl'};
async function ambil(n){const l=self.caches?await caches.open('pengecil-pdf').catch(()=>null):null;let r=await l?.match(ASAL+n).catch(()=>null);
 if(!r){r=await fetch(ASAL+n,{integrity:SIDIK[n],mode:'cors',credentials:'omit'});if(!r.ok)throw Error('Alat pengecil belum bisa diunduh.');await l?.put(ASAL+n,r.clone()).catch(()=>{})}
 return r}
onmessage=async e=>{try{
 const[js,wasm]=await Promise.all([ambil('gs.js').then(r=>r.blob()),ambil('gs.wasm').then(r=>r.arrayBuffer())]);
 importScripts(URL.createObjectURL(new Blob([js],{type:'text/javascript'})));
 const alamat=URL.createObjectURL(new Blob([wasm],{type:'application/wasm'}));let jumlah=0,sampai=0,baris='';const baca=t=>{let m=/pages \d+ through (\d+)/.exec(t);if(m)jumlah=+m[1];else if((m=/^Page (\d+)/.exec(t))&&jumlah){sampai=+m[1];postMessage({maju:sampai/jumlah})}};
 const M=await Module({wasmBinary:wasm,locateFile:()=>alamat,stdout:c=>{if(c===10){baca(baris);baris=''}else if(c)baris+=String.fromCharCode(c)},stderr(){},printErr(){}});
 M.FS.writeFile('a.pdf',new Uint8Array(await e.data.arrayBuffer()));
 const k=M.callMain(['-sDEVICE=pdfwrite','-dPDFSETTINGS=/ebook','-dCompatibilityLevel=1.5','-dNOPAUSE','-dBATCH','-dSAFER','-dAutoRotatePages=/None','-sOutputFile=b.pdf','a.pdf']);
 // Hasilnya hanya dipakai bila semua halaman ikut
 if(k||!jumlah||sampai!==jumlah)throw Error('PDF ini tidak bisa dikecilkan.');
 const h=M.FS.readFile('b.pdf');postMessage({hasil:new Blob([h],{type:'application/pdf'}),halaman:jumlah})}
catch(x){postMessage({galat:String(x?.message||x)})}};
