function query(input) {
  const q = String(input || '').trim()
  if (!q || q.length > 150) throw Error('Enter a song or artist (150 characters max).')
  return /\bkaraoke\b/i.test(q) ? q : q + ' karaoke'
}

async function search(input, page, key, request = fetch) {
  const q = query(input)
  if (!key) throw Error('Set YOUTUBE_API_KEY on the LAN server.')
  async function api(endpoint, params) {
    const response = await request('https://www.googleapis.com/youtube/v3/' + endpoint + '?' +
      new URLSearchParams(params), {headers:{'X-Goog-Api-Key':key}, signal:AbortSignal.timeout(9000)})
    const data = await response.json()
    if (response.status === 429 || /quota|limitExceeded/i.test(JSON.stringify(data.error)))
      throw Error('YouTube quota reached. Try again later.')
    if (!response.ok || !Array.isArray(data.items)) throw Error('YouTube request failed. Check server key and restrictions.')
    return data
  }
  const result = await api('search', {q, type:'video', videoEmbeddable:'true',
    part:'snippet', maxResults:10, ...(page ? {pageToken:page} : {})})
  const ids = result.items.map(item => item.id.videoId).filter(Boolean)
  if (!ids.length) return {items:[]}
  const details = await api('videos', {part:'contentDetails,snippet', id:ids.join(',')})
  return {next:result.nextPageToken, items:details.items.map(({id,snippet:s,contentDetails:c}) => ({
    id, title:s.title, channel:s.channelTitle, thumbnail:s.thumbnails.medium?.url || s.thumbnails.default.url,
    duration:c.duration.replace(/^P(T)?/,'').toLowerCase().replace(/([dhm])/g,'$1 ')
  }))}
}
module.exports = {query,search}
