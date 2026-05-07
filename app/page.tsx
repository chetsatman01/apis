export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-black text-white">
      <div className="container mx-auto px-4 py-12 max-w-6xl">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold mb-4 bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
            Streaming API Documentation
          </h1>
          <p className="text-gray-400 text-lg">
            Access multiple streaming sources with simple REST API calls
          </p>
        </div>

        {/* Quick Start */}
        <div className="bg-gray-800/50 backdrop-blur rounded-lg p-6 mb-8 border border-gray-700">
          <h2 className="text-2xl font-semibold mb-4 text-blue-400">Quick Start</h2>
          <div className="space-y-2 text-gray-300">
            <p><strong>Base URL:</strong> <code className="bg-gray-900 px-2 py-1 rounded">http://localhost:3000/api</code></p>
            <p><strong>Movie Example:</strong> TMDB ID <code className="bg-gray-900 px-2 py-1 rounded">1084242</code> (Zootopia 2)</p>
            <p><strong>Series Example:</strong> TMDB ID <code className="bg-gray-900 px-2 py-1 rounded">84958</code> (Loki)</p>
          </div>
        </div>

        {/* API Endpoints */}
        <div className="space-y-6">
          
          {/* Strings API */}
          <div className="bg-gray-800/50 backdrop-blur rounded-lg p-6 border border-gray-700">
            <div className="flex items-center gap-3 mb-4">
              <span className="bg-green-500 text-white px-3 py-1 rounded-full text-sm font-semibold">GET</span>
              <h3 className="text-xl font-semibold text-green-400">/api/strings</h3>
            </div>
            <p className="text-gray-400 mb-4">Fetch streams from <strong>mbox</strong> provider</p>
            
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-500 mb-1">Movie Request:</p>
                <code className="block bg-gray-900 p-3 rounded text-sm text-green-300 overflow-x-auto">
                  GET /api/strings?tmdb=1084242
                </code>
              </div>
              
              <div>
                <p className="text-sm text-gray-500 mb-1">Series Request:</p>
                <code className="block bg-gray-900 p-3 rounded text-sm text-green-300 overflow-x-auto">
                  GET /api/strings?tmdb=84958&s=1&e=1
                </code>
              </div>

              <div className="mt-4">
                <p className="text-sm text-gray-500 mb-2">Parameters:</p>
                <ul className="text-sm text-gray-400 space-y-1 ml-4">
                  <li><code className="text-blue-300">tmdb</code> - TMDB ID (required)</li>
                  <li><code className="text-blue-300">s</code> - Season number (for TV shows)</li>
                  <li><code className="text-blue-300">e</code> - Episode number (for TV shows)</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Mune API */}
          <div className="bg-gray-800/50 backdrop-blur rounded-lg p-6 border border-gray-700">
            <div className="flex items-center gap-3 mb-4">
              <span className="bg-green-500 text-white px-3 py-1 rounded-full text-sm font-semibold">GET</span>
              <h3 className="text-xl font-semibold text-green-400">/api/mune</h3>
            </div>
            <p className="text-gray-400 mb-4">Fetch streams from <strong>vidnest-*</strong> providers</p>
            
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-500 mb-1">Movie Request:</p>
                <code className="block bg-gray-900 p-3 rounded text-sm text-green-300 overflow-x-auto">
                  GET /api/mune?tmdb=1084242
                </code>
              </div>
              
              <div>
                <p className="text-sm text-gray-500 mb-1">Series Request:</p>
                <code className="block bg-gray-900 p-3 rounded text-sm text-green-300 overflow-x-auto">
                  GET /api/mune?tmdb=84958&s=1&e=1
                </code>
              </div>

              <div className="mt-4">
                <p className="text-sm text-gray-500 mb-2">Parameters:</p>
                <ul className="text-sm text-gray-400 space-y-1 ml-4">
                  <li><code className="text-blue-300">tmdb</code> - TMDB ID (required)</li>
                  <li><code className="text-blue-300">s</code> - Season number (for TV shows)</li>
                  <li><code className="text-blue-300">e</code> - Episode number (for TV shows)</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Videasy API */}
          <div className="bg-gray-800/50 backdrop-blur rounded-lg p-6 border border-gray-700">
            <div className="flex items-center gap-3 mb-4">
              <span className="bg-green-500 text-white px-3 py-1 rounded-full text-sm font-semibold">GET</span>
              <h3 className="text-xl font-semibold text-green-400">/api/videasy</h3>
            </div>
            <p className="text-gray-400 mb-4">Fetch streams from <strong>videasy-*</strong> providers (Neon, Yoru, Vyse, Killjoy, Harbor, Chamber, Fade, Raze)</p>
            
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-500 mb-1">Movie Request:</p>
                <code className="block bg-gray-900 p-3 rounded text-sm text-green-300 overflow-x-auto">
                  GET /api/videasy?tmdb=1084242
                </code>
              </div>
              
              <div>
                <p className="text-sm text-gray-500 mb-1">Series Request:</p>
                <code className="block bg-gray-900 p-3 rounded text-sm text-green-300 overflow-x-auto">
                  GET /api/videasy?tmdb=84958&s=1&e=1
                </code>
              </div>

              <div className="mt-4">
                <p className="text-sm text-gray-500 mb-2">Parameters:</p>
                <ul className="text-sm text-gray-400 space-y-1 ml-4">
                  <li><code className="text-blue-300">tmdb</code> - TMDB ID (required)</li>
                  <li><code className="text-blue-300">s</code> - Season number (for TV shows)</li>
                  <li><code className="text-blue-300">e</code> - Episode number (for TV shows)</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Fun API */}
          <div className="bg-gray-800/50 backdrop-blur rounded-lg p-6 border border-gray-700">
            <div className="flex items-center gap-3 mb-4">
              <span className="bg-green-500 text-white px-3 py-1 rounded-full text-sm font-semibold">GET</span>
              <h3 className="text-xl font-semibold text-green-400">/api/fun</h3>
            </div>
            <p className="text-gray-400 mb-4">Fetch streams from <strong>VidNest Fun</strong> provider</p>
            
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-500 mb-1">Movie Request:</p>
                <code className="block bg-gray-900 p-3 rounded text-sm text-green-300 overflow-x-auto">
                  GET /api/fun?tmdb=1084242
                </code>
              </div>
              
              <div>
                <p className="text-sm text-gray-500 mb-1">Series Request:</p>
                <code className="block bg-gray-900 p-3 rounded text-sm text-green-300 overflow-x-auto">
                  GET /api/fun?tmdb=84958&s=1&e=1
                </code>
              </div>

              <div className="mt-4">
                <p className="text-sm text-gray-500 mb-2">Parameters:</p>
                <ul className="text-sm text-gray-400 space-y-1 ml-4">
                  <li><code className="text-blue-300">tmdb</code> - TMDB ID (required)</li>
                  <li><code className="text-blue-300">s</code> - Season number (for TV shows)</li>
                  <li><code className="text-blue-300">e</code> - Episode number (for TV shows)</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Bee API */}
          <div className="bg-gray-800/50 backdrop-blur rounded-lg p-6 border border-gray-700">
            <div className="flex items-center gap-3 mb-4">
              <span className="bg-green-500 text-white px-3 py-1 rounded-full text-sm font-semibold">GET</span>
              <h3 className="text-xl font-semibold text-green-400">/api/bee</h3>
            </div>
            <p className="text-gray-400 mb-4">Fetch streams from <strong>XPrime</strong> provider (finger, primebox, eek, facile)</p>
            
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-500 mb-1">Movie Request:</p>
                <code className="block bg-gray-900 p-3 rounded text-sm text-green-300 overflow-x-auto">
                  GET /api/bee?tmdb=1084242
                </code>
              </div>
              
              <div>
                <p className="text-sm text-gray-500 mb-1">Series Request:</p>
                <code className="block bg-gray-900 p-3 rounded text-sm text-green-300 overflow-x-auto">
                  GET /api/bee?tmdb=84958&s=1&e=1
                </code>
              </div>

              <div className="mt-4">
                <p className="text-sm text-gray-500 mb-2">Parameters:</p>
                <ul className="text-sm text-gray-400 space-y-1 ml-4">
                  <li><code className="text-blue-300">tmdb</code> - TMDB ID (required)</li>
                  <li><code className="text-blue-300">s</code> - Season number (for TV shows)</li>
                  <li><code className="text-blue-300">e</code> - Episode number (for TV shows)</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Lofi API */}
          <div className="bg-gray-800/50 backdrop-blur rounded-lg p-6 border border-gray-700">
            <div className="flex items-center gap-3 mb-4">
              <span className="bg-green-500 text-white px-3 py-1 rounded-full text-sm font-semibold">GET</span>
              <h3 className="text-xl font-semibold text-green-400">/api/lofi</h3>
            </div>
            <p className="text-gray-400 mb-4">Fetch streams from <strong>Lofi</strong> provider</p>
            
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-500 mb-1">Movie Request:</p>
                <code className="block bg-gray-900 p-3 rounded text-sm text-green-300 overflow-x-auto">
                  GET /api/lofi?tmdb=1084242
                </code>
              </div>
              
              <div>
                <p className="text-sm text-gray-500 mb-1">Series Request:</p>
                <code className="block bg-gray-900 p-3 rounded text-sm text-green-300 overflow-x-auto">
                  GET /api/lofi?tmdb=84958&s=1&e=1
                </code>
              </div>

              <div className="mt-4">
                <p className="text-sm text-gray-500 mb-2">Parameters:</p>
                <ul className="text-sm text-gray-400 space-y-1 ml-4">
                  <li><code className="text-blue-300">tmdb</code> - TMDB ID (required)</li>
                  <li><code className="text-blue-300">s</code> - Season number (for TV shows)</li>
                  <li><code className="text-blue-300">e</code> - Episode number (for TV shows)</li>
                </ul>
              </div>
            </div>
          </div>

        </div>

        {/* Response Format */}
        <div className="bg-gray-800/50 backdrop-blur rounded-lg p-6 mt-8 border border-gray-700">
          <h2 className="text-2xl font-semibold mb-4 text-purple-400">Response Format</h2>
          <p className="text-gray-400 mb-4">All endpoints return JSON with the following structure:</p>
          <pre className="bg-gray-900 p-4 rounded text-sm text-gray-300 overflow-x-auto">
{`{
  "success": true,
  "tmdbId": "1084242",
  "type": "movie",
  "sources": [
    {
      "id": "strings-1",
      "url": "https://...",
      "quality": "1080p",
      "type": "mp4",
      "server": "String Hindi"
    }
  ]
}`}
          </pre>
        </div>

        {/* cURL Examples */}
        <div className="bg-gray-800/50 backdrop-blur rounded-lg p-6 mt-8 border border-gray-700">
          <h2 className="text-2xl font-semibold mb-4 text-yellow-400">cURL Examples</h2>
          
          <div className="space-y-4">
            <div>
              <p className="text-sm text-gray-500 mb-2">Fetch movie streams:</p>
              <code className="block bg-gray-900 p-3 rounded text-sm text-yellow-300 overflow-x-auto">
                curl "http://localhost:3000/api/strings?tmdb=1084242"
              </code>
            </div>

            <div>
              <p className="text-sm text-gray-500 mb-2">Fetch series streams:</p>
              <code className="block bg-gray-900 p-3 rounded text-sm text-yellow-300 overflow-x-auto">
                curl "http://localhost:3000/api/mune?tmdb=84958&s=1&e=1"
              </code>
            </div>

            <div>
              <p className="text-sm text-gray-500 mb-2">Pretty print JSON:</p>
              <code className="block bg-gray-900 p-3 rounded text-sm text-yellow-300 overflow-x-auto">
                curl "http://localhost:3000/api/bee?tmdb=1084242" | jq
              </code>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center mt-12 text-gray-500 text-sm">
          <p>Built with Next.js • All endpoints support both movies and TV series</p>
        </div>
      </div>
    </div>
  );
}
