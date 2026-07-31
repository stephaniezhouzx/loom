const HTML_CONTENT_TYPE = 'text/html'

async function withAbsoluteSocialImage(response, requestUrl) {
  const contentType = response.headers.get('content-type') ?? ''

  if (!contentType.includes(HTML_CONTENT_TYPE)) {
    return response
  }

  const origin = new URL(requestUrl).origin
  const html = await response.text()
  const headers = new Headers(response.headers)
  headers.delete('content-length')

  return new Response(
    html.replaceAll('content="/og.png"', `content="${origin}/og.png"`),
    {
      status: response.status,
      statusText: response.statusText,
      headers,
    },
  )
}

export default {
  async fetch(request, env) {
    let response = await env.ASSETS.fetch(request)
    const url = new URL(request.url)
    const isPageRequest =
      request.method === 'GET' && !url.pathname.split('/').pop()?.includes('.')

    if (response.status === 404 && isPageRequest) {
      const indexUrl = new URL('/index.html', request.url)
      response = await env.ASSETS.fetch(new Request(indexUrl, request))
    }

    return withAbsoluteSocialImage(response, request.url)
  },
}
