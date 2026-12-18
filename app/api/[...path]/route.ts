import fs from 'node:fs'
import {pipeline} from 'node:stream/promises'
import {Readable} from 'node:stream'
import {randomUUID,timingSafeEqual,createHash} from 'node:crypto'
const dir=process.cwd()+'/media/'
const json=Response.json
const error=(status:number)=>new Response(null,{status})
const hash=(s:string)=>createHash('sha256').update(s).digest()
function rows(){return fs.existsSync(dir)?fs.readdirSync(dir).filter(f=>f.endsWith('.json')).map(f=>JSON.parse(fs.readFileSync(dir+f,'utf8'))).sort((a,b)=>b.created-a.created):[]}
function save(m:any){fs.writeFileSync(dir+m.id+'.tmp',JSON.stringify(m));fs.renameSync(dir+m.id+'.tmp',dir+m.id+'.json')}
let feed:any[]=[],due=0,warning=''
function merge(local:any[]){
 const ids=new Set(local.map(m=>m.catalogId))
 return [...local,...feed.filter(m=>!ids.has(m.id))]
}
export async function GET(r:Request){
 const u=new URL(r.url), op=u.pathname.split('/').pop()
 if(op==='movies'){
 const project = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || (process.env.TMDB_TOKEN ? '' : 'https://nguvkyxfbhnibolqsnxb.supabase.co')
 if(project){
   try{
     const endpoint = new URL('/functions/v1/catalogue', project)
     if(endpoint.protocol!=='https:')throw Error('Invalid Supabase URL')
     const res=await fetch(endpoint,{next:{revalidate:300},signal:AbortSignal.timeout(9500)})
     if(!res.ok)throw Error('Catalogue unavailable')
     const payload=await res.json()
     if(!Array.isArray(payload.movies)||!payload.movies.length)throw Error('No listings')
     feed=payload.movies.filter((m:any)=>/^tm[0-9]+$/.test(m.id)).map(({id,title,year,category,codes,language,description,poster,external,youtubeId}:any)=>{
       const page = typeof external==='string' && /^https:\/\/(www\.)?downloadwella\.com\//.test(external) ? external : undefined
       const yt = typeof youtubeId==='string' && /^[A-Za-z0-9_-]{11}$/.test(youtubeId) ? youtubeId : undefined
       return {id,title,year,category,codes,language,description,poster,youtubeId:yt,external:yt?'https://www.youtube.com/watch?v='+yt:page}
     })
     warning=payload.partial?'Some sections could not be updated.':''
   }catch{warning='Supabase catalogue unavailable. Showing saved or demo titles.'}
 }else if(process.env.TMDB_TOKEN && Date.now()>due){
 due=Date.now()+3600000
 try{
 const res=await fetch('https://api.themoviedb.org/3/movie/now_playing?region=NG&language=en-US',{headers:{Authorization:'Bearer '+process.env.TMDB_TOKEN},cache:'no-store',signal:AbortSignal.timeout(6500)})
 feed=(await res.json()).results.map((m:any)=>({id:'tm'+m.id,title:m.title,year:m.release_date?.slice(0,4),category:'In cinemas',codes:m.genre_ids,language:m.original_language,description:m.overview,poster:m.poster_path?'https://image.tmdb.org/t/p/w500'+m.poster_path:''}))
 warning=''
 }catch{warning='Release feed unavailable. Showing saved titles.';due=Date.now()+60000}
 }
 return json({movies:[...merge(rows())],warning},{headers:{'Cache-Control':'no-store'}})
 }
 const m=rows().find(x=>x.id===op)
 if(!m?.src||u.searchParams.has('download')&&!m.download)return error(404)
 const file=dir+m.id+'.mp4',size=fs.statSync(file).size,range=r.headers.get('range')
 const match=range?.match(/^bytes=(\d+)-(\d*)$/)
 const start=Number(match?.[1]||0),end=Math.min(Number(match?.[2]||size-1),size-1)
 if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})
 const h=new Headers({'Content-Type':'video/mp4','Content-Length':String(end-start+1),'Accept-Ranges':'bytes'})
 if(match)h.set('Content-Range',`bytes ${start}-${end}/${size}`)
 if(u.searchParams.has('download'))h.set('Content-Disposition','attachment; filename="nosapa-'+m.id+'.mp4"')
 return new Response(Readable.toWeb(fs.createReadStream(file,{start,end})) as any,{headers:h,status:match?206:200})
}
export async function POST(r:Request){
 const key=process.env.ADMIN_KEY
 if(!key||key.length<16||!timingSafeEqual(hash(r.headers.get('authorization')||''),hash('Bearer '+key)))return error(403)
 const op=new URL(r.url).pathname.split('/').pop()
 if(op==='login')return json(true)
 fs.mkdirSync(dir,{recursive:true})
 const data=JSON.parse(decodeURIComponent(r.headers.get('x-movie')||'{}'))
 const old=rows().find(m=>m.id===data.id)
 if(op==='remove'&&old){for(const ext of ['.json','.mp4'])fs.rmSync(dir+old.id+ext,{force:true});return json(true)}
 const id=old?.id||randomUUID()
 if(!data.title?.trim()||data.poster&&!/^https:\/\//.test(data.poster))return error(400)
 if(op==='link'||op==='youtube'){
  let link:URL
  try{link=new URL(data.external)}catch{return error(400)}
  if(link.protocol!=='https:'||link.username||link.password||link.port||old?.src)return error(400)
  let youtubeId:string|undefined
  if(op==='youtube'){
   const parts=link.pathname.split('/').filter(Boolean)
   let video=null
   if(link.hostname==='youtu.be'&&parts.length===1)video=parts[0]
   else if(['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com'].includes(link.hostname)){
    if(link.pathname==='/watch')video=link.searchParams.get('v')
    else if(parts.length===2&&['shorts','live','embed'].includes(parts[0]))video=parts[1]
   }
   if(!video||!/^[a-zA-Z0-9_-]{11}$/.test(video))return error(400)
   youtubeId=video
   const time=link.searchParams.get('t')||link.searchParams.get('start')
   link=new URL('https://www.youtube.com/watch?v='+video)
   if(time&&/^[0-9hms]{1,16}$/.test(time))link.searchParams.set('t',time)
  }else if(!['downloadwella.com','www.downloadwella.com'].includes(link.hostname)||link.pathname==='/')return error(400)
  const catalogId=old?.catalogId||data.catalogId
  if(catalogId&&(!/^tm[0-9]+$/.test(catalogId)||rows().some(m=>m.catalogId===catalogId&&m.id!==id)))return error(409)
  const {title,year,category,description,poster,review,tags}=data
  save({id,title,year,category,description,poster,review,tags,catalogId,youtubeId,external:link.href,created:old?.created||Date.now()})
  return json({id})
 }
 if(op==='upload'&&!old&&r.body){
 const file=dir+id
 try{
 let n=0
 await pipeline(Readable.fromWeb(r.body as any),async function*(source){for await(const chunk of source){n+=chunk.length;if(n>5*1024**3)throw Error();yield chunk}},fs.createWriteStream(file+'.part'))
 const fd=fs.openSync(file+'.part','r'),b=Buffer.alloc(12)
 fs.readSync(fd,b);fs.closeSync(fd)
 if(b.toString('ascii',4,8)!=='ftyp')throw Error()
 fs.renameSync(file+'.part',file+'.mp4')
 }catch{fs.rmSync(file+'.part',{force:true});return error(400)}
 }else if(op!=='edit'||!old?.src)return error(400)
 const {title,category,year,description,poster,download,review}=data
 if(data.tags && typeof data.tags!=='string')return error(400)
 save({tags:data.tags,id,title,year,category,description,poster,download:!!download,review,created:old?.created||Date.now(),src:'/api/'+id})
 return json({id})
}
