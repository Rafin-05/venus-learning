'use client';
import {useState} from 'react';
import {api} from '../lib/api';
import {FileUp, ImagePlus, LoaderCircle} from 'lucide-react';
export default function AssetUpload({purpose,course,onUploaded,label}:{purpose:'avatar'|'thumbnail'|'contest_poster'|'document';course?:number;onUploaded:(url:string)=>void;label?:string}) {
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function upload(event:React.ChangeEvent<HTMLInputElement>) {
  const file=event.target.files?.[0];if(!file)return;setError('');
  if(file.size>5*1024*1024){setError('Choose a file smaller than 5 MiB.');return;}
  setBusy(true);
  try {
   const body=new FormData();body.append('file',file);body.append('purpose',purpose);if(course)body.append('course',String(course));
   const data=await api<{url:string}>('/uploads/',{method:'POST',body});
   onUploaded(data.url);
  } catch(err){setError(err instanceof Error?err.message:'Upload failed.');}finally{setBusy(false);event.target.value='';}
 }
 const title=busy?'Uploading your file…':label||`Upload ${purpose.replace('_',' ')}`;
 const hint=purpose==='document'?'PDF file · up to 5 MiB':'JPEG, PNG or WEBP · up to 5 MiB'+(purpose==='thumbnail'?' · changing it sends the course for review':'');
 return <div className="field"><label className={`upload-bar${busy?' is-busy':''}`}><span className="upload-bar-icon" aria-hidden="true">{busy?<LoaderCircle size={24} className="upload-spin"/>:purpose==='document'?<FileUp size={24}/>:<ImagePlus size={24}/>}</span><span className="upload-bar-copy"><strong>{title}</strong><small>{hint}</small></span><span className="upload-bar-action">{busy?'Please wait':'Choose file'}</span><input type="file" hidden accept={purpose==='document'?'.pdf,application/pdf':'image/jpeg,image/png,image/webp'} onChange={upload} disabled={busy}/></label>{error&&<p className="form-error" role="alert">{error}</p>}</div>;
}
