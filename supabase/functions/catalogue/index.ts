// Public read-only catalogue. The caller cannot choose upstream URLs or headers.
type Movie = {
  id:number; title:string; overview?:string; original_language?:string
  poster_path?:string; release_date?:string; genre_ids?:number[]
}
type Listing = { id:string; title:string; category:string; year:string; description:string; language:string; codes:number[]; poster:string }
const sections = [
  ['movie/now_playing?region=NG&language=en-US','In Nigerian cinemas'],
  ['trending/movie/week?language=en-US','Trending this week'],
  ['movie/popular?language=en-US','Popular worldwide']
]
let cached:Listing[] = []
let nextRefresh = 0
let refreshing:Promise<void>|undefined
let partial = false
async function refresh(token:string) {
  const batches = await Promise.allSettled(sections.map(async ([path,category]) => {
    const result = await fetch('https://api.themoviedb.org/3/'+path,{
      headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(6000)
    })
    if(!result.ok) throw Error('Upstream status '+result.status)
    const body = await result.json()
    if(!Array.isArray(body.results))throw Error('Invalid catalogue')
    return (body.results as Movie[]).filter(m=>Number.isSafeInteger(m.id)&&m.title).map(m=>({
      id:'tm'+m.id,title:m.title,category,description:m.overview||'',
      year:m.release_date?.slice(0,4)||'',codes:m.genre_ids||[],language:m.original_language||'',
      poster:m.poster_path?'https://image.tmdb.org/t/p/w500'+m.poster_path:''
    }))
  }))
  const entries = new Map<string,Listing>()
  for(const batch of batches)if(batch.status==='fulfilled'){
    for(const m of batch.value)if(!entries.has(m.id))entries.set(m.id,m)
  }
  partial = !entries.size || batches.some(b=>b.status==='rejected')
  if(entries.size) cached=[...entries.values()]
  nextRefresh=Date.now()+(partial?60000:3600000)
}
Deno.serve(async req=>{
  if(req.method!=='GET')return new Response(null,{status:405})
  const token=Deno.env.get('TMDB_TOKEN')?.trim()
  if(!token)return Response.json({error:'Missing TMDB_TOKEN'},{status:503})
  if(Date.now()>=nextRefresh){
    refreshing ??= refresh(token).finally(()=>{refreshing=undefined})
    await refreshing
  }
  if(!cached.length)return Response.json({error:'Catalogue unavailable'},{status:502})
  return Response.json({movies:cached,partial},{headers:{'Cache-Control':'public, max-age=60'}})
})
