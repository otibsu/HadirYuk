import {useEffect,useRef,useState} from 'react';
import {CreditCard,Palette,ChevronDown,ChevronUp,ImagePlus,Trash2,RefreshCw,Save,ShieldCheck} from 'lucide-react';
import {client} from './supabase';
import {cardStyles,designEqual,normalizeDesign,logoSrc,printable,type CardOptions} from './card-design.mjs';
import {renderCard,samplePerson} from './cards';
import {compressSchoolLogo} from './school-logo';
import {getPortrait} from './portraits';
import {message,type Person,type School} from './types';

type Model={saved:CardOptions;draft:CardOptions;revision:number|null};
function modelFrom(school:School):Model{const options=normalizeDesign(school.branding);return {saved:options,draft:options,revision:typeof school.branding_revision==='number'?school.branding_revision:null}}
export function useSchoolCardDesign(schoolId:string,school:School,onPersisted?:(options:CardOptions,revision:number)=>void){
 const [model,setModel]=useState<Model>(()=>modelFrom(school)),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const busy=useRef(false);
 const remote=typeof school.branding_revision==='number'?school.branding_revision:null;
 useEffect(()=>{
  if(remote===null)return;
  setModel(prev=>{if(prev.revision!==null&&remote<=prev.revision)return prev;
    // Never overwrite a local edit silently when another device changes the design.
    if(!designEqual(prev.saved,prev.draft))return prev;
    return modelFrom(school);
  });
 },[remote,school.branding]);
 const dirty=!designEqual(model.saved,model.draft);
 const conflict=remote!==null&&model.revision!==null&&remote>model.revision;
 function change(next:CardOptions){if(busy.current)return;setModel(m=>({...m,draft:normalizeDesign(next)}));setError('');setNotice('')}
 async function save(){
  if(busy.current||!dirty)return;
  if(model.revision===null){setError('Jalankan SQL v0.5.1 dahulu agar desain dapat disimpan lintas perangkat.');return}
  if(conflict){setError('Desain sekolah berubah di perangkat lain. Muat ulang desain tersimpan dahulu.');return}
  busy.current=true;setSaving(true);setError('');setNotice('');
  try{
   const {data,error}=await client.rpc('hy_save_school_branding',{p_school:schoolId,p_revision:model.revision,p_design:model.draft});
   if(error)throw Error(error.code==='40001'?'Desain sudah berubah. Muat ulang desain server sebelum menyimpan.':error.code==='PGRST202'?'SQL v0.5.1 belum tersedia. Jalankan migrasi di Supabase.':error.message);
   if(!data||typeof data.branding_revision!=='number'||data.branding_revision!==model.revision+1||!designEqual(data.branding,model.draft))throw Error('Respons penyimpanan belum terkonfirmasi. Muat ulang desain server sebelum mengulang.');
   const saved=normalizeDesign(data.branding);setModel({saved,draft:saved,revision:data.branding_revision});onPersisted?.(saved,data.branding_revision);setNotice('Desain sekolah berhasil disimpan.');
  }catch(e){setError(message(e))}finally{busy.current=false;setSaving(false)}
 }
 async function reload(){
  if(busy.current)return;
  if(dirty&&!window.confirm('Buang perubahan desain yang belum disimpan dan muat desain terbaru?'))return;
  busy.current=true;setSaving(true);setError('');setNotice('');
  try{
   const {data,error}=await client.from('hy_schools').select('branding,branding_revision').eq('id',schoolId).single();
   if(error)throw Error(error.message);
   if(!data||typeof data.branding_revision!=='number')throw Error('Migrasi desain belum tersedia.');
   const saved=normalizeDesign(data.branding);setModel({saved,draft:saved,revision:data.branding_revision});onPersisted?.(saved,data.branding_revision);setNotice('Desain terbaru dimuat.');
  }catch(e){setError(message(e))}finally{busy.current=false;setSaving(false)}
 }
 function reset(){if(busy.current)return;setModel(m=>({...m,draft:m.saved}));setError('');setNotice('')}
 return {options:model.draft,change,save,reload,reset,saving,error,notice,dirty,conflict,persistent:model.revision!==null};
}
type Studio=ReturnType<typeof useSchoolCardDesign>;
const palette=['#184c92','#0f766e','#334155','#9333a8','#b45309','#b91c1c'];
export function CardStudio({schoolId,school,people,studio,printing}:{schoolId:string;school:School;people:Person[];studio:Studio;printing:boolean}){
 const {options,change,save,reload,reset,saving,error,notice,dirty,conflict,persistent}=studio;
 const [open,setOpen]=useState(false),[mobileView,setMobileView]=useState<'settings'|'preview'>('settings'),[previewKey,setPreviewKey]=useState('sample:student'),[logoBusy,setLogoBusy]=useState(false),[logoError,setLogoError]=useState(''),[preview,setPreview]=useState(''),[previewError,setPreviewError]=useState(''),[previewBusy,setPreviewBusy]=useState(false);
 const [photoState,setPhotoState]=useState<{key:string;src:string|null;error:string}|null>(null);
 const candidates=people.filter(printable),actual=candidates.find(p=>previewKey==='person:'+p.id);
 const sample=!actual,kind=previewKey==='sample:teacher'?'teacher':previewKey==='sample:employee'?'employee':'student';
 const person=actual||samplePerson(kind);
 const photoKey=actual&&actual.hasPhoto&&options.showPhoto?actual.id:'';
 const disabled=printing||saving||logoBusy;
 useEffect(()=>{
  if(!photoKey){setPhotoState(null);return}
  let live=true;setPhotoState(null);
  void getPortrait(schoolId,photoKey).then(src=>{if(live)setPhotoState({key:photoKey,src,error:src?'':'Foto profil tidak tersedia. Kartu menggunakan placeholder.'})}).catch(()=>{if(live)setPhotoState({key:photoKey,src:null,error:'Foto gagal dimuat. Periksa koneksi sebelum mencetak.'})});
  return()=>{live=false}
 },[schoolId,photoKey]);
 useEffect(()=>{
  if(!open)return;
  let live=true;setPreviewError('');setPreviewBusy(true);setPreview('');
  if(photoKey&&photoState?.key!==photoKey)return()=>{live=false};
  const timer=window.setTimeout(()=>{void renderCard(person,school,options,photoKey?photoState?.src||null:null,sample).then(canvas=>{if(live){setPreview(canvas.toDataURL('image/png'));setPreviewBusy(false)}canvas.width=0;canvas.height=0}).catch(e=>{if(live){setPreviewError(message(e));setPreviewBusy(false)}})},120);
  return()=>{live=false;window.clearTimeout(timer)};
 },[open,previewKey,actual?.name,actual?.code,actual?.className,actual?.qr,actual?.kind,school.name,school.year,options,photoKey,photoState,sample]);
 function update<K extends keyof CardOptions>(key:K,value:CardOptions[K]){change({...options,[key]:value})}
 async function upload(file:File){
  if(disabled)return;setLogoBusy(true);setLogoError('');
  try{const logo=await compressSchoolLogo(file);change({...options,logo})}catch(e){setLogoError(message(e))}finally{setLogoBusy(false)}
 }
 const logo=logoSrc(options.logo);
 return <section className="panel card-studio">
  <div className="card-studio-heading"><div className="card-studio-heading-name"><span className="studio-icon"><CreditCard size={22}/></span><div><h2>Studio ID Card</h2><p>{cardStyles[options.style].name} · {options.columns*3} kartu / A4 {!persistent?'· Mode sementara':dirty?'· Belum disimpan':'· Desain sekolah'}</p></div></div><button className="secondary" type="button" aria-expanded={open} aria-controls="card-studio-controls" onClick={()=>setOpen(x=>!x)}>{open?<ChevronUp size={18}/>:<Palette size={18}/>} {open?'Tutup studio':'Buka studio'}</button></div>
  {open&&<div id="card-studio-controls" className="card-studio-body">
   {!persistent&&<div className="notice studio-wide" role="status">Desain masih dapat dipratinjau dan dicetak. Jalankan satu migrasi SQL v0.5.1 untuk menyimpan logo dan desain lintas perangkat.</div>}
   {conflict&&<div className="error studio-wide" role="alert">Desain tersimpan telah berubah di perangkat lain. Muat ulang sebelum menyimpan.</div>}
   {notice&&<div className="notice studio-wide" role="status">{notice}</div>}{error&&<div className="error studio-wide" role="alert">{error}</div>}
   <div className="studio-mobile-tabs studio-wide" role="group" aria-label="Tampilan studio pada ponsel"><button type="button" aria-pressed={mobileView==='settings'} className={mobileView==='settings'?'selected':''} onClick={()=>setMobileView('settings')}>Pengaturan</button><button type="button" aria-pressed={mobileView==='preview'} className={mobileView==='preview'?'selected':''} onClick={()=>setMobileView('preview')}>Pratinjau</button></div><div className={'studio-controls '+(mobileView==='settings'?'studio-mobile-active':'')}>
    <div className="studio-group"><h3>Identitas sekolah</h3><div className="studio-logo-row"><div className="studio-logo">{logo?<img src={logo} alt="Logo sekolah"/>:<ImagePlus size={25}/>}</div><div className="studio-logo-actions"><label className="secondary portrait-upload studio-upload">{logoBusy?'Memproses…':logo?'Ganti logo':'Unggah logo'}<input aria-label="Unggah logo sekolah" type="file" accept="image/png,image/jpeg,image/webp" disabled={disabled} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void upload(f)}}/></label>{logo&&<button type="button" className="secondary small" disabled={disabled} onClick={()=>{update('logo',null);setLogoError('')}}><Trash2 size={15}/> Hapus</button>}<small>PNG, JPG, WebP · maksimal 5 MB.</small></div></div>{logoError&&<div className="error" role="alert">{logoError}</div>}</div>
    <div className="studio-group"><h3>Desain dan warna</h3><div className="studio-themes" role="group" aria-label="Pilih desain kartu">{Object.entries(cardStyles).map(([key,style])=><button type="button" key={key} className={'studio-theme '+(options.style===key?'selected':'')} aria-pressed={options.style===key} disabled={disabled} onClick={()=>change({...options,style:key as CardOptions['style'],accent:style.accent})}><span className="studio-theme-swatch" style={{background:style.paper}}><i style={{background:style.accent}}/><b/><b/></span>{style.name}</button>)}</div>
     <div className="studio-colors"><span className="studio-field-label">Warna utama</span><div className="studio-swatches" role="group" aria-label="Pilihan warna">{palette.map(color=><button type="button" key={color} className={'studio-color '+(options.accent===color?'selected':'')} style={{background:color}} aria-label={'Warna '+color} aria-pressed={options.accent===color} disabled={disabled} onClick={()=>update('accent',color)}/>)}</div><label className="studio-custom-color">Warna kustom<input aria-label="Warna utama kustom" type="color" value={options.accent} disabled={disabled} onChange={e=>update('accent',e.target.value)}/><code>{options.accent.toUpperCase()}</code></label></div>
    </div>
    <div className="studio-group"><h3>Isi kartu dan cetak</h3><div className="studio-switches"><label className="check"><input type="checkbox" checked={options.showPhoto} disabled={disabled} onChange={e=>update('showPhoto',e.target.checked)}/> Tampilkan foto</label><label className="check"><input type="checkbox" checked={options.showClass} disabled={disabled} onChange={e=>update('showClass',e.target.checked)}/> Kelas / jabatan</label></div><div className="form-grid"><label>Layout A4<select aria-label="Layout A4" value={options.columns} disabled={disabled} onChange={e=>update('columns',Number(e.target.value) as 2|3)}><option value={3}>9 kartu (3 × 3)</option><option value={2}>6 kartu (2 × 3)</option></select></label><label>Jarak potong (mm)<select aria-label="Jarak potong" value={options.gap} disabled={disabled} onChange={e=>update('gap',Number(e.target.value))}>{[2,3,4,5,6,7,8].map(n=><option key={n} value={n}>{n} mm</option>)}</select></label></div></div>
    <div className="studio-actions"><button className="secondary" type="button" disabled={disabled||!dirty} onClick={reset}>Batalkan perubahan</button>{persistent?<><button className="secondary" type="button" disabled={disabled} onClick={()=>void reload()}><RefreshCw size={16}/> Muat ulang</button><button type="button" disabled={disabled||!dirty||conflict} onClick={()=>void save()}><Save size={16}/> {saving?'Memproses…':'Simpan desain'}</button></>:<button type="button" className="secondary" disabled={disabled} onClick={()=>void reload()}><RefreshCw size={16}/> Cek migrasi</button>}</div>
    <button type="button" className="secondary studio-preview-shortcut" onClick={()=>{setMobileView('preview');document.getElementById('card-studio-controls')?.scrollIntoView({block:'start'})}}>Lihat pratinjau</button><small className="studio-note">{dirty?'Perubahan belum tersimpan. Cetak dari daftar profil menggunakan desain yang sedang dipratinjau.':'Cetak dari daftar profil menggunakan desain ini.'}</small>
   </div>
   <div className={'studio-preview-column '+(mobileView==='preview'?'studio-mobile-active':'')}>
    <label>Pratinjau kartu<select aria-label="Pratinjau kartu" value={actual?previewKey:previewKey.startsWith('sample:')?previewKey:'sample:student'} onChange={e=>setPreviewKey(e.target.value)}><optgroup label="Contoh (QR tidak aktif)"><option value="sample:student">Kartu pelajar</option><option value="sample:teacher">Kartu guru</option><option value="sample:employee">Kartu karyawan</option></optgroup>{candidates.length>0&&<optgroup label="Profil aktif pada daftar">{candidates.map(p=><option key={p.id} value={'person:'+p.id}>{p.name} · {p.code}</option>)}</optgroup>}</select></label>
    <div className="studio-preview-stage">{preview?<img className="studio-preview-card" src={preview} alt={sample?'Contoh kartu identitas, QR tidak aktif':'Pratinjau kartu aktif '+person.name}/>:<div className="studio-preview-placeholder" role="status">{previewBusy?'Memuat pratinjau…':'Pratinjau belum tersedia'}</div>}</div>
    {previewError&&<div className="error" role="alert">{previewError}</div>}{photoKey&&photoState?.error&&<p className="studio-note" role="status">{photoState.error}</p>}
    <span className="studio-dimensions">53,98 × 85,60 mm · portrait (CR80)</span>
    <div className="studio-sheet-info"><div className="studio-sheet" style={{gridTemplateColumns:'repeat('+options.columns+',1fr)'}} aria-label={options.columns*3+' kartu di kertas A4'}>{Array.from({length:options.columns*3},(_,i)=><i key={i}/>)}</div><div><strong>{options.columns*3} kartu / halaman</strong><small>A4 · cetak PDF pada skala 100%, jangan Fit to Page.</small></div></div>
    <small className="studio-note"><ShieldCheck size={15}/> QR asli tidak berubah saat desain disunting. Perlakukan kartu/PDF aktif sebagai data pribadi.</small>
   </div>
  </div>}
 </section>
}
