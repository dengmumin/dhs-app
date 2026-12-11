const cacheName = 'dhs-web-shared-workbooks-v1'
const shareEndpoint = new URL('share-workbook', self.registration.scope)
const sizeLimit = 25 * 1024 * 1024
const maxAge = 60 * 60 * 1000

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', event => {
  if (event.request.method === 'POST' && event.request.url === shareEndpoint.href) {
    event.respondWith(receiveWorkbook(event.request))
  }
})

async function receiveWorkbook(request) {
  const destination = new URL(self.registration.scope)
  try {
    const formLimit = sizeLimit + 64 * 1024
    const body = request.body?.getReader()
    const chunks = []
    let received = 0
    if (body) {
      for (;;) {
        const { value, done } = await body.read()
        if (done) break
        received += value.byteLength
        if (received > formLimit) {
          await body.cancel()
          destination.searchParams.set('dhs-share', 'invalid')
          return Response.redirect(destination.href, 303)
        }
        chunks.push(value)
      }
    }
    const form = body
      ? await new Response(new Blob(chunks), { headers: request.headers }).formData()
      : await request.formData()
    const files = form.getAll('workbook')
    const file = files[0]
    if (files.length !== 1 || !(file instanceof File) ||
        !/\.xlsx$/i.test(file.name) || file.size === 0 || file.size > sizeLimit) {
      destination.searchParams.set('dhs-share', 'invalid')
      return Response.redirect(destination.href, 303)
    }

    const now = Date.now()
    destination.searchParams.set('dhs-share', `${now}-${crypto.randomUUID()}`)
    const cache = await caches.open(cacheName)
    for (const key of await cache.keys()) {
      const url = new URL(key.url)
      const shareId = url.searchParams.get('dhs-share')
      if (url.pathname === destination.pathname && shareId &&
          now - Number(shareId.split('-')[0]) > maxAge) await cache.delete(key)
    }
    await cache.put(destination.href, new Response(file, {
      headers: { 'X-Workbook-Name': encodeURIComponent(file.name) },
    }))
  } catch {
    destination.searchParams.set('dhs-share', 'failed')
  }
  return Response.redirect(destination.href, 303)
}
